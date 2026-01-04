import React, { useState, useCallback, useRef } from 'react';
import { FileUpload } from './FileUpload';
import { PDFViewer } from './PDFViewer';
import { Toolbar } from './Toolbar';
import { SignatureModal } from './SignatureModal';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useToolSettings } from '@/hooks/useToolSettings';
import { useSavedSignature } from '@/hooks/useSavedSignature';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import { toast } from 'sonner';

export function PDFEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [pendingSignaturePos, setPendingSignaturePos] = useState<{x: number, y: number} | null>(null);
  const signatureImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const { annotations, selectedId, setSelectedId, addAnnotation, updateAnnotation, removeAnnotation, clearAll, undo, redo, canUndo, canRedo } = useAnnotations();
  const { activeTool, setActiveTool, settings, updateSetting } = useToolSettings();
  const { savedSignature, saveSignature, deleteSignature, hasSignature } = useSavedSignature();

  const handlePlaceSignature = useCallback((x: number, y: number) => {
    if (hasSignature && savedSignature) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x,
        y,
        dataUrl: savedSignature,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
    } else {
      setPendingSignaturePos({ x, y });
      setSignatureModalOpen(true);
    }
  }, [hasSignature, savedSignature, addAnnotation, currentPage]);

  const handleSaveSignature = useCallback((dataUrl: string) => {
    saveSignature(dataUrl);
    if (pendingSignaturePos) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x: pendingSignaturePos.x,
        y: pendingSignaturePos.y,
        dataUrl,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
      setPendingSignaturePos(null);
    }
    toast.success('החתימה נשמרה');
  }, [saveSignature, pendingSignaturePos, addAnnotation, currentPage]);

  // Helper function to preload signature images
  const preloadSignatureImages = useCallback(async () => {
    const signatureAnnotations = annotations.filter(a => a.type === 'signature');
    const promises = signatureAnnotations.map(async (ann) => {
      if (ann.type === 'signature' && !signatureImagesRef.current.has(ann.id)) {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            signatureImagesRef.current.set(ann.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = ann.dataUrl;
        });
      }
    });
    await Promise.all(promises);
  }, [annotations]);

  // Render annotations directly onto a canvas
  const renderAnnotationsToCanvas = useCallback((ctx: CanvasRenderingContext2D, pageAnnotations: typeof annotations, outputScale: number) => {
    pageAnnotations.forEach((ann) => {
      if (ann.type === 'text') {
        ctx.save();
        ctx.font = `${ann.fontSize * outputScale}px Arial`;
        ctx.fillStyle = ann.color;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        
        const lines = ann.content.split('\n');
        lines.forEach((line, i) => {
          ctx.fillText(line, (ann.x + 40) * outputScale, (ann.y + 5 + i * ann.fontSize * 1.2) * outputScale);
        });
        ctx.restore();
      } else if (ann.type === 'markX' || ann.type === 'markV') {
        ctx.save();
        const baseSize = 12;
        const size = (baseSize + ann.size * 3) * outputScale;
        ctx.font = `bold ${size * 0.8}px Arial`;
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ann.type === 'markX' ? '✗' : '✓', ann.x * outputScale, ann.y * outputScale);
        ctx.restore();
      } else if (ann.type === 'draw') {
        ctx.save();
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = ann.strokeWidth * outputScale;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ann.paths.forEach((point, i) => {
          if (i === 0) {
            ctx.moveTo(point.x * outputScale, point.y * outputScale);
          } else {
            ctx.lineTo(point.x * outputScale, point.y * outputScale);
          }
        });
        ctx.stroke();
        ctx.restore();
      } else if (ann.type === 'signature') {
        const img = signatureImagesRef.current.get(ann.id);
        if (img) {
          ctx.drawImage(
            img,
            ann.x * outputScale,
            ann.y * outputScale,
            ann.width * outputScale,
            ann.height * outputScale
          );
        }
      }
    });
  }, []);

  const handleDownloadPDF = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין PDF להורדה...');
    try {
      // Preload signature images first
      await preloadSignatureImages();
      
      // Load the original PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;
      
      // Create jsPDF document
      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 2 });
      
      const pdf = new jsPDF({
        orientation: firstViewport.width > firstViewport.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [firstViewport.width, firstViewport.height],
      });
      
      // Render each page
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        if (pageNum > 1) {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2 });
          pdf.addPage([viewport.width, viewport.height]);
        }
        
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2 });
        
        // Create canvas for this page
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d')!;
        
        // Render PDF page
        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
        
        // Render annotations for this page
        const pageAnnotations = annotations.filter(a => a.pageIndex === pageNum);
        renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
        
        // Add to PDF
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, viewport.width, viewport.height);
      }
      
      pdf.save('document.pdf');
      toast.success('PDF הורד בהצלחה');
    } catch (err) {
      console.error(err);
      toast.error('שגיאה ביצירת PDF');
    }
  }, [file, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleDownloadImage = useCallback(async () => {
    if (!file) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין תמונה להורדה...');
    try {
      // Preload signature images first
      await preloadSignatureImages();
      
      // Load the original PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;
      
      // Render current page
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 2 });
      
      // Create canvas
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      
      // Render PDF page
      await page.render({
        canvasContext: ctx,
        viewport: viewport,
      }).promise;
      
      // Render annotations for this page
      const pageAnnotations = annotations.filter(a => a.pageIndex === currentPage);
      renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
      
      // Download as image
      const link = document.createElement('a');
      link.download = `document-page-${currentPage}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('תמונה הורדה בהצלחה');
    } catch (err) {
      console.error(err);
      toast.error('שגיאה ביצירת תמונה');
    }
  }, [file, currentPage, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleNewFile = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    clearAll();
    signatureImagesRef.current.clear();
  }, [clearAll]);

  if (!file) {
    return <FileUpload onFileSelect={setFile} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Toolbar
        activeTool={activeTool}
        onToolChange={setActiveTool}
        fontSize={settings.fontSize}
        onFontSizeChange={(v) => updateSetting('fontSize', v)}
        markSize={settings.markSize}
        onMarkSizeChange={(v) => updateSetting('markSize', v)}
        strokeWidth={settings.strokeWidth}
        onStrokeWidthChange={(v) => updateSetting('strokeWidth', v)}
        hasSignature={hasSignature}
        onUseSignature={() => {}}
        onCreateSignature={() => setSignatureModalOpen(true)}
        onDeleteSignature={() => { deleteSignature(); toast.success('החתימה נמחקה'); }}
        onDownloadPDF={handleDownloadPDF}
        onDownloadImage={handleDownloadImage}
        onClearAll={() => { clearAll(); toast.success('כל ההערות נמחקו'); }}
        scale={scale}
        onZoomIn={() => setScale(s => Math.min(3, s + 0.25))}
        onZoomOut={() => setScale(s => Math.max(0.5, s - 0.25))}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onNewFile={handleNewFile}
      />

      <PDFViewer
        file={file}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        totalPages={totalPages}
        onTotalPagesChange={setTotalPages}
        scale={scale}
        onScaleChange={setScale}
        annotations={annotations}
        onAnnotationAdd={addAnnotation}
        onAnnotationUpdate={updateAnnotation}
        onAnnotationRemove={removeAnnotation}
        selectedId={selectedId}
        onSelect={setSelectedId}
        activeTool={activeTool}
        toolSettings={settings}
        onPlaceSignature={handlePlaceSignature}
      />

      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSave={handleSaveSignature}
      />
    </div>
  );
}
