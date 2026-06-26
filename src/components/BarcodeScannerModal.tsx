import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type { CameraDevice } from 'html5-qrcode';
import { Camera, X, AlertCircle, RefreshCw, Zap, ZapOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
  fieldName: string;
}

const isBarcodeDetectorSupported = typeof window !== 'undefined' && 'BarcodeDetector' in window;

export default function BarcodeScannerModal({ isOpen, onClose, onScanSuccess, fieldName }: BarcodeScannerModalProps) {
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isScannerActive, setIsScannerActive] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [scanSuccess, setScanSuccess] = useState<boolean>(false);
  const [scannedValue, setScannedValue] = useState<string>('');
  
  // Advanced WebRTC Controls & Diagnostics
  const [isTorchSupported, setIsTorchSupported] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const nativeScanLoopIdRef = useRef<number | null>(null);
  const nativeCallbackIdRef = useRef<number | null>(null);

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);
  const firstDecodeAttemptTimeRef = useRef<number>(0);
  const scannerId = "barcode-scanner-viewport";

  const addLog = (msg: string) => {
    console.log(`[BarcodeScanner] ${msg}`);
    setDebugLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`].slice(-40));
  };

  const stopScanner = async (): Promise<void> => {
    addLog("Releasing camera stream tracks & decoder loops...");
    if (hintTimeoutRef.current) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setShowHint(false);

    // 1. Terminate Native scan loop
    if (nativeScanLoopIdRef.current) {
      cancelAnimationFrame(nativeScanLoopIdRef.current);
      nativeScanLoopIdRef.current = null;
    }
    if (nativeCallbackIdRef.current && videoRef.current && (videoRef.current as any).cancelVideoFrameCallback) {
      (videoRef.current as any).cancelVideoFrameCallback(nativeCallbackIdRef.current);
      nativeCallbackIdRef.current = null;
    }

    // 2. Terminate WebRTC native media tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        track.stop();
        addLog(`Camera source stopped: "${track.label}"`);
      });
      localStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsTorchOn(false);
    setIsTorchSupported(false);

    // 3. Stop fallback html5-qrcode
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
        addLog("Stopped fallback html5-qrcode scanner.");
      } catch (err) {
        console.error("Failed to stop html5-qrcode scanner:", err);
      }
    }
    setIsScannerActive(false);
  };

  const startNativeScanner = async (cameraId: string) => {
    setError(null);
    setIsScannerActive(false);
    setShowHint(false);
    setScanSuccess(false);
    startTimeRef.current = Date.now();
    firstDecodeAttemptTimeRef.current = 0;

    await stopScanner();
    addLog("Initializing native BarcodeDetector engine...");

    const videoElement = videoRef.current;
    if (!videoElement) {
      addLog("DOM Error: Reference to video element not found.");
      setError("Video initialization placeholder missing. Please reload.");
      return;
    }

    try {
      // Build constraints
      const constraints: MediaStreamConstraints = {
        video: {
          deviceId: cameraId ? { exact: cameraId } : undefined,
          facingMode: cameraId ? undefined : "environment",
          width: { ideal: 1920, min: 1280 },
          height: { ideal: 1080, min: 720 },
          frameRate: { ideal: 30, min: 20 },
        }
      };

      addLog(`Requesting camera feed. Constraints: ${JSON.stringify(constraints.video)}`);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      videoElement.srcObject = stream;

      const track = stream.getVideoTracks()[0];
      addLog(`Video stream bound to track: "${track.label}"`);

      // Query Capabilities
      let capabilities: any = {};
      if (track.getCapabilities) {
        capabilities = track.getCapabilities() as any;
        addLog(`Camera capabilities: ${JSON.stringify(capabilities)}`);
      }
      
      const settings = track.getSettings();
      addLog(`Camera settings: Resolution=${settings.width}x${settings.height}, FPS=${settings.frameRate}`);

      // Apply focus & exposure constraints
      const constraintsToApply: any = {};
      if (capabilities.focusMode && capabilities.focusMode.includes('continuous')) {
        constraintsToApply.focusMode = 'continuous';
        constraintsToApply.advanced = [{ focusMode: 'continuous' }];
        addLog("Autofocus mode locked to: continuous.");
      } else {
        addLog("Autofocus Mode: Default (continuous focus not supported natively by this track).");
      }

      if (capabilities.exposureMode && capabilities.exposureMode.includes('continuous')) {
        constraintsToApply.exposureMode = 'continuous';
      }
      if (capabilities.whiteBalanceMode && capabilities.whiteBalanceMode.includes('continuous')) {
        constraintsToApply.whiteBalanceMode = 'continuous';
      }

      if (capabilities.torch) {
        setIsTorchSupported(true);
        addLog("Flashlight/Torch is supported on this camera sensor.");
      }

      if (Object.keys(constraintsToApply).length > 0) {
        try {
          await track.applyConstraints(constraintsToApply);
          addLog("Autofocus and exposure constraints applied successfully.");
        } catch (cErr: any) {
          addLog(`Autofocus constraints failed to apply: ${cErr.message}`);
        }
      }

      // Setup BarcodeDetector
      addLog("Initializing BarcodeDetector instance...");
      const BarcodeDetectorClass = (window as any).BarcodeDetector;
      const supportedFormats = await BarcodeDetectorClass.getSupportedFormats();
      addLog(`Device supported formats: ${JSON.stringify(supportedFormats)}`);

      const targets = ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'];
      const activeFormats = targets.filter(f => supportedFormats.includes(f));
      addLog(`Configured formats: ${JSON.stringify(activeFormats)}`);

      const detector = new BarcodeDetectorClass({ formats: activeFormats });
      addLog(`BarcodeDetector active. Ready in ${Date.now() - startTimeRef.current}ms.`);

      setIsScannerActive(true);

      hintTimeoutRef.current = setTimeout(() => {
        setShowHint(true);
      }, 4000);

      // Scan Loop
      const scanLoop = async () => {
        if (!localStreamRef.current) return; // Released

        if (videoElement.readyState >= 2) {
          if (firstDecodeAttemptTimeRef.current === 0) {
            firstDecodeAttemptTimeRef.current = Date.now();
            addLog(`Decoder processing started: frame decode loop active after ${firstDecodeAttemptTimeRef.current - startTimeRef.current}ms.`);
          }

          try {
            const barcodes = await detector.detect(videoElement);
            if (barcodes.length > 0) {
              const value = barcodes[0].rawValue;
              if (value && value.trim()) {
                addLog(`Decoded barcode: "${value}" in ${Date.now() - startTimeRef.current}ms.`);
                
                if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
                setScanSuccess(true);
                setScannedValue(value.trim());

                setTimeout(() => {
                  stopScanner().then(() => {
                    onScanSuccess(value.trim());
                    onClose();
                  });
                }, 700);
                return;
              }
            }
          } catch (detErr: any) {
            if (Math.random() < 0.05) {
              addLog(`Frame scan warning: ${detErr.message || detErr}`);
            }
          }
        }

        // Setup next frame scan
        if ((videoElement as any).requestVideoFrameCallback) {
          nativeCallbackIdRef.current = (videoElement as any).requestVideoFrameCallback(scanLoop);
        } else {
          nativeScanLoopIdRef.current = requestAnimationFrame(scanLoop);
        }
      };

      if ((videoElement as any).requestVideoFrameCallback) {
        nativeCallbackIdRef.current = (videoElement as any).requestVideoFrameCallback(scanLoop);
      } else {
        scanLoop();
      }

    } catch (err: any) {
      addLog(`Camera start failure: ${err.message || String(err)}`);
      setError(`Failed to access camera source: ${err.message || String(err)}`);
    }
  };

  const startFallbackScanner = async (cameraId: string) => {
    setError(null);
    setIsScannerActive(false);
    setShowHint(false);
    setScanSuccess(false);
    startTimeRef.current = Date.now();

    await stopScanner();
    addLog("Initializing html5-qrcode fallback scanner...");

    const container = document.getElementById(scannerId);
    if (!container) {
      addLog("Container DOM element missing.");
      setError("Scanner placeholder viewport missing.");
      return;
    }

    try {
      const scanner = new Html5Qrcode(scannerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E
        ],
        verbose: false
      });
      html5QrCodeRef.current = scanner;

      await scanner.start(
        cameraId,
        {
          fps: 24,
          qrbox: (width, height) => {
            const boxWidth = Math.min(Math.floor(width * 0.85), 480);
            const boxHeight = Math.min(Math.floor(height * 0.55), 180);
            return { width: boxWidth, height: boxHeight };
          },
          aspectRatio: 1.777778, // 16:9
          videoConstraints: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: "environment"
          }
        },
        (decodedText) => {
          if (decodedText && decodedText.trim()) {
            addLog(`Fallback match! value: "${decodedText.trim()}"`);
            if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
            setScanSuccess(true);
            setScannedValue(decodedText.trim());
            
            setTimeout(() => {
              stopScanner().then(() => {
                onScanSuccess(decodedText.trim());
                onClose();
              });
            }, 700);
          }
        },
        () => {
          // Ignore verbose scanner output
        }
      );
      
      setIsScannerActive(true);
      addLog("html5-qrcode fallback decoder engine ready.");

      hintTimeoutRef.current = setTimeout(() => {
        setShowHint(true);
      }, 4000);

      // Lock autofocus on fallback
      try {
        const capabilities = scanner.getRunningTrackCapabilities() as any;
        const constraintsToApply: any = {};
        if (capabilities.focusMode && capabilities.focusMode.includes("continuous")) {
          constraintsToApply.focusMode = "continuous";
          constraintsToApply.advanced = [{ focusMode: "continuous" }];
        }
        if (Object.keys(constraintsToApply).length > 0) {
          await scanner.applyVideoConstraints(constraintsToApply);
          addLog("Autofocus settings applied on fallback track.");
        }
      } catch (trackErr) {
        // Safe to ignore fallback constraint warnings
      }

    } catch (err: any) {
      addLog(`Fallback scanner setup failed: ${err.message || String(err)}`);
      setError(`Fallback scanner error: ${err.message || String(err)}`);
    }
  };

  const startScanner = async (cameraId: string) => {
    if (isBarcodeDetectorSupported) {
      await startNativeScanner(cameraId);
    } else {
      await startFallbackScanner(cameraId);
    }
  };

  const toggleTorch = async () => {
    if (!localStreamRef.current) return;
    const track = localStreamRef.current.getVideoTracks()[0];
    try {
      const nextTorch = !isTorchOn;
      addLog(`Toggling hardware camera torch: ${nextTorch ? 'ON' : 'OFF'}`);
      await track.applyConstraints({
        advanced: [{ torch: nextTorch }]
      } as any);
      setIsTorchOn(nextTorch);
    } catch (e: any) {
      addLog(`Flashlight toggle error: ${e.message}`);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    addLog(`Scanner loaded. Context: secure=${window.isSecureContext}, BarcodeDetector=${isBarcodeDetectorSupported}`);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Your browser context does not support camera access. Make sure HTTPS is enabled.");
      return;
    }

    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          setCameras(devices);
          addLog(`Identified ${devices.length} capture devices.`);
          devices.forEach((d, i) => addLog(`Device ${i+1}: label="${d.label}", id="${d.id}"`));
          
          const backCam = devices.find(d => 
            d.label.toLowerCase().includes('back') || 
            d.label.toLowerCase().includes('environment') || 
            d.label.toLowerCase().includes('rear')
          );
          
          const defaultId = backCam ? backCam.id : devices[0].id;
          addLog(`Setting default camera input to ID: "${defaultId}"`);
          setSelectedCameraId(defaultId);
        } else {
          setError("No video devices detected on this hardware.");
          addLog("Video hardware query returned 0 devices.");
        }
      })
      .catch((err: any) => {
        console.error("Camera query failed:", err);
        addLog(`Camera query failed: ${err.message || String(err)}`);
        const errMsg = err.message || String(err);
        if (errMsg.includes("Permission") || errMsg.includes("NotAllowedError")) {
          setError("Camera permission denied. Please allow access in browser site settings.");
        } else {
          setError(`Media device check error: ${errMsg}`);
        }
      });

    return () => {
      stopScanner();
    };
  }, [isOpen]);

  useEffect(() => {
    if (selectedCameraId && isOpen) {
      const timer = setTimeout(() => {
        startScanner(selectedCameraId);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [selectedCameraId, isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white rounded-2xl shadow-2xl w-[90vw] md:w-full md:max-w-2xl overflow-hidden border border-slate-100 flex flex-col"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-teal-50/50">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-teal-600" />
              <h3 className="font-semibold text-slate-800 text-base">
                Scan Barcode for <span className="text-teal-600 font-bold">{fieldName}</span>
              </h3>
            </div>
            
            <div className="flex items-center gap-3">
              {isTorchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`p-1.5 rounded-lg transition-colors flex items-center justify-center border shadow-sm ${
                    isTorchOn 
                      ? 'bg-amber-100 text-amber-600 border-amber-200' 
                      : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                  }`}
                  title={isTorchOn ? "Turn Flashlight OFF" : "Turn Flashlight ON"}
                >
                  {isTorchOn ? <Zap className="w-4 h-4 fill-amber-500 text-amber-500" /> : <ZapOff className="w-4 h-4" />}
                </button>
              )}
              
              <button
                type="button"
                onClick={() => {
                  stopScanner().then(() => onClose());
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scanner Viewport */}
          <div className="p-5 flex flex-col gap-4">
            <style>{`
              @keyframes laser-sweep {
                0% { top: 5%; }
                50% { top: 95%; }
                100% { top: 5%; }
              }
              .scanner-laser-line {
                position: absolute;
                left: 0;
                right: 0;
                height: 2.5px;
                background-color: rgb(20 184 166);
                box-shadow: 0 0 12px rgb(20 184 166), 0 0 6px rgb(20 184 166);
                animation: laser-sweep 2s infinite ease-in-out;
              }
              #barcode-scanner-viewport video {
                object-fit: cover !important;
                border-radius: 0.75rem;
              }
            `}</style>

            <div className="relative w-full aspect-video bg-slate-950 rounded-xl overflow-hidden shadow-inner flex items-center justify-center border border-slate-900">
              {isBarcodeDetectorSupported ? (
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover rounded-xl"
                  autoPlay
                  playsInline
                  muted
                />
              ) : (
                <div id={scannerId} className="w-full h-full" />
              )}

              {/* Targeting Overlay */}
              {isScannerActive && !error && !scanSuccess && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-slate-950/20">
                  <div className="w-[85%] h-[55%] border-2 border-teal-500 rounded-xl relative flex items-center justify-center shadow-[0_0_0_400px_rgba(2,6,23,0.6)]">
                    {/* Pulsing laser */}
                    <div className="scanner-laser-line" />
                    
                    {/* Framing corners */}
                    <div className="absolute top-[-2px] left-[-2px] w-5 h-5 border-t-2 border-l-2 border-teal-400 rounded-tl-md" />
                    <div className="absolute top-[-2px] right-[-2px] w-5 h-5 border-t-2 border-r-2 border-teal-400 rounded-tr-md" />
                    <div className="absolute bottom-[-2px] left-[-2px] w-5 h-5 border-b-2 border-l-2 border-teal-400 rounded-bl-md" />
                    <div className="absolute bottom-[-2px] right-[-2px] w-5 h-5 border-b-2 border-r-2 border-teal-400 rounded-br-md" />
                  </div>
                </div>
              )}

              {/* Success Tick Overlay */}
              {scanSuccess && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-teal-600/90 text-white z-10">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-2 shadow-lg animate-bounce">
                      <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="text-lg font-bold">Successfully Scanned!</p>
                    <p className="text-sm opacity-80 font-mono tracking-wider">{scannedValue}</p>
                  </motion.div>
                </div>
              )}

              {/* Hold Steady Indicator */}
              {isScannerActive && !error && !scanSuccess && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/60 backdrop-blur-md border border-white/10 text-[10px] text-teal-200 font-bold tracking-wider uppercase shadow-md select-none animate-pulse">
                  Hold steady...
                </div>
              )}

              {/* Status indicators */}
              {!isScannerActive && !error && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950 text-slate-400">
                  <div className="flex flex-col items-center gap-3">
                    <RefreshCw className="w-8 h-8 text-teal-500 animate-spin" />
                    <p className="text-sm font-medium">Initializing camera feed...</p>
                  </div>
                </div>
              )}

              {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950 p-6 text-center">
                  <div className="flex flex-col items-center gap-3 text-red-400 max-w-xs">
                    <AlertCircle className="w-10 h-10 text-red-500 shrink-0" />
                    <p className="text-sm font-semibold text-slate-200">Scanner Error</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{error}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Instruction / Camera selector */}
            {!error && (
              <div className="flex flex-col gap-3">
                <div className="h-6 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    {showHint ? (
                      <motion.p
                        key="hint-closer"
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="text-xs text-amber-500 font-semibold text-center select-none"
                      >
                        If the barcode is too small, try moving closer and hold steady.
                      </motion.p>
                    ) : (
                      <motion.p
                        key="instruction-align"
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="text-xs text-slate-500 text-center font-medium select-none"
                      >
                        Align the barcode within the central frame to scan automatically.
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {cameras.length > 1 && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Active Camera Source
                    </label>
                    <select
                      value={selectedCameraId}
                      onChange={(e) => setSelectedCameraId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white font-medium text-slate-700 cursor-pointer shadow-sm transition-shadow"
                    >
                      {cameras.map((camera, index) => (
                        <option key={camera.id} value={camera.id}>
                          {camera.label || `Camera ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Diagnostics Console */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowDiagnostics(!showDiagnostics)}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1 focus:outline-none"
              >
                {showDiagnostics ? 'Hide System Diagnostics' : 'Show System Diagnostics'}
              </button>
              
              {showDiagnostics && (
                <div className="mt-2 p-2.5 bg-slate-950 rounded-xl text-[10px] font-mono text-slate-300 max-h-40 overflow-y-auto custom-scrollbar border border-slate-900 shadow-inner">
                  {debugLogs.length === 0 ? (
                    <span className="text-slate-500">No logs generated yet.</span>
                  ) : (
                    debugLogs.map((log, idx) => (
                      <div key={idx} className="leading-relaxed border-b border-slate-900/50 pb-0.5 last:border-b-0">
                        {log}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  stopScanner().then(() => onClose());
                }}
                className="w-full px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-colors text-center"
              >
                Close Scanner
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
