import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeSvg({ value, height = 52, width = 1.8, fontSize = 13, showText = true }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, String(value), {
        format: 'CODE128',
        width,
        height,
        displayValue: showText,
        font: 'JetBrains Mono',
        fontSize,
        margin: 6,
        background: '#ffffff',
        lineColor: '#0f172a',
      });
    } catch {
      // Fallback ignored if value is temporarily empty/invalid
    }
  }, [value, height, width, fontSize, showText]);

  if (!value) return null;
  return <svg ref={svgRef} style={{ maxWidth: '100%', height: 'auto' }} />;
}
