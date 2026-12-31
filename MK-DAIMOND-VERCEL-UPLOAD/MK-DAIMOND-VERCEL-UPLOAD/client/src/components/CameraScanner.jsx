import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';

export default function CameraScanner({ onDetected, onClose }) {
  const containerId = 'md-diamond-camera-reader';
  const scannerRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const html5QrCode = new Html5Qrcode(containerId);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (decodedText) => {
          if (!active) return;
          active = false;
          html5QrCode
            .stop()
            .catch(() => {})
            .finally(() => {
              onDetected(decodedText.trim());
            });
        },
        () => {}
      )
      .catch((err) => {
        if (active) {
          setError(
            err?.message ||
              'Camera access unavailable. You can use a USB/Bluetooth barcode scanner or type the barcode manually.'
          );
        }
      });

    return () => {
      active = false;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [onDetected]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="card-title">
            <Camera size={18} />
            Camera Barcode Scanner
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div
            id={containerId}
            style={{
              width: '100%',
              minHeight: 240,
              borderRadius: 10,
              overflow: 'hidden',
              background: '#0f172a',
            }}
          />
          {error ? (
            <div className="error-banner" style={{ marginTop: 12, textAlign: 'left' }}>
              {error}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: 12.5, marginTop: 12 }}>
              Align the diamond packet barcode inside the box. It will auto-detect and load details.
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
