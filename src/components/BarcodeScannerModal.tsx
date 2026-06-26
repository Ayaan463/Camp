import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import type { CameraDevice } from 'html5-qrcode';
import { Camera, X, AlertCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
  fieldName: string;
}

export default function BarcodeScannerModal({ isOpen, onClose, onScanSuccess, fieldName }: BarcodeScannerModalProps) {
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isScannerActive, setIsScannerActive] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [scanSuccess, setScanSuccess] = useState<boolean>(false);
  const [scannedValue, setScannedValue] = useState<string>('');
  
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scannerId = "barcode-scanner-viewport";

  const stopScanner = async (): Promise<void> => {
    if (hintTimeoutRef.current) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setShowHint(false);
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch (err) {
        console.error("Failed to stop html5-qrcode scanner:", err);
      }
    }
    setIsScannerActive(false);
  };

  const startScanner = async (cameraId: string) => {
    setError(null);
    setIsScannerActive(false);
    setShowHint(false);
    setScanSuccess(false);

    // Make sure we stop any active scanning
    await stopScanner();

    // Check if the container is still in the DOM
    const container = document.getElementById(scannerId);
    if (!container) {
      console.warn("Scanner container DOM element not found, rescheduling start");
      return;
    }

    try {
      // Create Html5Qrcode instance specifying ONLY the requested formats for optimized speed & reliability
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
          fps: 24, // Widescreen smooth rendering
          qrbox: (width, height) => {
            // Significantly larger viewport/scanning box for easy alignment
            const boxWidth = Math.min(Math.floor(width * 0.85), 480);
            const boxHeight = Math.min(Math.floor(height * 0.55), 180);
            return { width: boxWidth, height: boxHeight };
          },
          aspectRatio: 1.777778, // Widescreen 16:9
          videoConstraints: {
            // High-resolution camera feed constraints
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            facingMode: "environment"
          }
        },
        (decodedText) => {
          if (decodedText && decodedText.trim()) {
            if (hintTimeoutRef.current) {
              clearTimeout(hintTimeoutRef.current);
            }
            setScanSuccess(true);
            setScannedValue(decodedText.trim());
            
            // Failsafe screen release and completion after brief visual success tick
            setTimeout(() => {
              stopScanner().then(() => {
                onScanSuccess(decodedText.trim());
                onClose();
              });
            }, 700);
          }
        },
        () => {
          // Ignore frame scan failures
        }
      );
      
      setIsScannerActive(true);

      // Trigger user suggestion hint if scanning takes more than 4 seconds
      hintTimeoutRef.current = setTimeout(() => {
        setShowHint(true);
      }, 4000);

      // Dynamically lock camera continuous autofocus/exposure/white balance
      try {
        const capabilities = scanner.getRunningTrackCapabilities() as any;
        const constraintsToApply: any = {};
        
        if (capabilities.focusMode && capabilities.focusMode.includes('continuous')) {
          constraintsToApply.focusMode = 'continuous';
          constraintsToApply.advanced = [{ focusMode: 'continuous' }];
        }
        if (capabilities.exposureMode && capabilities.exposureMode.includes('continuous')) {
          constraintsToApply.exposureMode = 'continuous';
        }
        if (capabilities.whiteBalanceMode && capabilities.whiteBalanceMode.includes('continuous')) {
          constraintsToApply.whiteBalanceMode = 'continuous';
        }

        if (Object.keys(constraintsToApply).length > 0) {
          await scanner.applyVideoConstraints(constraintsToApply);
          console.log("Locked camera track settings successfully:", constraintsToApply);
        }
      } catch (trackErr) {
        console.warn("Track properties autofocus lock skipped:", trackErr);
      }

    } catch (err: any) {
      console.error("Failed to start html5-qrcode scanner:", err);
      const errMsg = err.message || String(err);
      if (errMsg.includes("NotReadableError") || errMsg.includes("in use") || errMsg.includes("Could not start video source")) {
        setError("Camera is already in use by another tab or app. Please close other apps and try again.");
      } else if (errMsg.includes("Permission") || errMsg.includes("NotAllowedError")) {
        setError("Camera permission denied. Please enable camera permission in your browser settings.");
      } else {
        setError(`Failed to start camera: ${errMsg}`);
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Your browser does not support webcam access. Please use Chrome, Safari, Edge, or Firefox.");
      return;
    }

    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          setCameras(devices);
          
          // Select back camera or environment camera if available
          const backCam = devices.find(d => 
            d.label.toLowerCase().includes('back') || 
            d.label.toLowerCase().includes('environment') || 
            d.label.toLowerCase().includes('rear')
          );
          setSelectedCameraId(backCam ? backCam.id : devices[0].id);
        } else {
          setError("No cameras found on this device.");
        }
      })
      .catch((err: any) => {
        console.error("Failed to get video devices:", err);
        const errMsg = err.message || String(err);
        if (errMsg.includes("Permission") || errMsg.includes("NotAllowedError")) {
          setError("Camera permission denied. Please allow access when prompted or check browser settings.");
        } else if (errMsg.includes("Requested device not found") || errMsg.includes("DevicesNotFoundError")) {
          setError("No camera found on this device.");
        } else {
          setError(`Camera setup error: ${errMsg}`);
        }
      });

    return () => {
      stopScanner();
    };
  }, [isOpen]);

  useEffect(() => {
    if (selectedCameraId && isOpen) {
      // Small timeout to guarantee DOM has painted container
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
              {/* Scan box frame (always present when active) */}
              <div id={scannerId} className="w-full h-full" />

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
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-2 shadow-lg">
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
