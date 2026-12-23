import React, { useEffect, useRef, useState } from 'react';
import { ResumeDocument } from '../../types/resume';
import { ResumeCanvas } from '../ResumeCanvas';

const NOOP = () => {};

/** A read-only resume page that shrinks to the width it is given. */
export const ScaledResume: React.FC<{ doc: ResumeDocument; cropToPage?: boolean }> = ({ doc, cropToPage }) => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ scale: 0.4, height: 0 });
  const [pageWidth, pageHeight] = doc.layout.paperSize === 'a4' ? [794, 1123] : [816, 1056];

  useEffect(() => {
    const frame = frameRef.current;
    const page = pageRef.current;
    if (!frame || !page) return;
    const measure = () => {
      if (frame.clientWidth === 0) return;
      const scale = frame.clientWidth / pageWidth;
      setSize({ scale, height: (cropToPage ? pageHeight : page.offsetHeight) * scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(page);
    return () => observer.disconnect();
  }, [cropToPage, pageWidth, pageHeight]);

  return (
    <div ref={frameRef} className="w-full overflow-hidden bg-white" style={{ height: size.height }}>
      <div
        ref={pageRef}
        style={{ width: pageWidth, transform: `scale(${size.scale})`, transformOrigin: 'top left' }}
      >
        <ResumeCanvas doc={doc} onChangeDoc={NOOP} readOnly />
      </div>
    </div>
  );
};
