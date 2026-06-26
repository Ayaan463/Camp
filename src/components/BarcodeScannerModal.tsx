import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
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
  
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerId = "barcode-scanner-viewport";

  const stopScanner = async (): Promise<void> => {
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

    // Make sure we stop any active scanning
    await stopScanner();

    // Check if the container is still in the DOM
    const container = document.getElementById(scannerId);
    if (!container) {
      console.warn("Scanner container DOM element not found, rescheduling start");
      return;
    }

    try {
      const scanner = new Html5Qrcode(scannerId);
      html5QrCodeRef.current = scanner;

      await scanner.start(
        cameraId,
        {
          fps: 15,
          qrbox: (width, height) => {
            // Wider aspect ratio box ideal for 1D/linear barcodes on tubes
            const boxWidth = Math.min(Math.floor(width * 0.85), 320);
            const boxHeight = Math.min(Math.floor(height * 0.45), 140);
            return { width: boxWidth, height: boxHeight };
          },
          aspectRatio: 1.777778, // 16:9
        },
        (decodedText) => {
          if (decodedText && decodedText.trim()) {
            onScanSuccess(decodedText.trim());
            stopScanner().then(() => onClose());
          }
        },
        () => {
          // Ignore verbose scanner errors for frame-by-frame missing code
        }
      );
      setIsScannerActive(true);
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
          className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 flex flex-col"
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
                height: 2px;
                background-color: rgb(20 184 166);
                box-shadow: 0 0 10px rgb(20 184 166), 0 0 4px rgb(20 184 166);
                animation: laser-sweep 2.5s infinite ease-in-out;
              }
              #barcode-scanner-viewport video {
                object-fit: cover !important;
                border-radius: 0.5rem;
              }
            `}</style>

            <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden shadow-inner flex items-center justify-center border border-slate-900">
              {/* Scan box frame (always present when active) */}
              <div id={scannerId} className="w-full h-full" />

              {/* Targeting Overlay */}
              {isScannerActive && !error && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-slate-950/20">
                  <div className="w-[80%] h-[35%] border-2 border-teal-500/80 rounded-xl relative flex items-center justify-center shadow-[0_0_0_200px_rgba(2,6,23,0.65)]">
                    {/* Pulsing laser */}
                    <div className="scanner-laser-line" />
                    
                    {/* Framing corners */}
                    <div className="absolute top-[-2px] left-[-2px] w-4 h-4 border-t-2 border-l-2 border-teal-400 rounded-tl-md" />
                    <div className="absolute top-[-2px] right-[-2px] w-4 h-4 border-t-2 border-r-2 border-teal-400 rounded-tr-md" />
                    <div className="absolute bottom-[-2px] left-[-2px] w-4 h-4 border-b-2 border-l-2 border-teal-400 rounded-bl-md" />
                    <div className="absolute bottom-[-2px] right-[-2px] w-4 h-4 border-b-2 border-r-2 border-teal-400 rounded-br-md" />
                  </div>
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
                <p className="text-xs text-slate-500 text-center font-medium">
                  Align the barcode within the central region to decode.
                </p>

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
