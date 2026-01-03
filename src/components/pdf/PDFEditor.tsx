import React, { useState, useCallback } from 'react';
import { FileUpload } from './FileUpload';
import { PDFViewer } from './PDFViewer';
import { Toolbar } from './Toolbar';
import { SignatureModal } from './SignatureModal';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useToolSettings } from '@/hooks/useToolSettings';
import { useSavedSignature } from '@/hooks/useSavedSignature';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { toast } from 'sonner';

export function PDFEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [pendingSignaturePos, setPendingSignaturePos] = useState<{x: number, y: number} | null>(null);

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

  const handleDownloadPDF = useCallback(async () => {
    const pdfContainer = document.querySelector('.relative.bg-card') as HTMLElement;
    if (!pdfContainer) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין PDF להורדה...');
    try {
      const canvas = await html2canvas(pdfContainer, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [canvas.width, canvas.height],
      });
      
      pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
      pdf.save('document.pdf');
      toast.success('PDF הורד בהצלחה');
    } catch (err) {
      console.error(err);
      toast.error('שגיאה ביצירת PDF');
    }
  }, []);

  const handleDownloadImage = useCallback(async () => {
    const pdfContainer = document.querySelector('.relative.bg-card') as HTMLElement;
    if (!pdfContainer) {
      toast.error('לא נמצא PDF');
      return;
    }
    
    toast.info('מכין תמונה להורדה...');
    try {
      const canvas = await html2canvas(pdfContainer, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      
      const link = document.createElement('a');
      link.download = 'document.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('תמונה הורדה בהצלחה');
    } catch (err) {
      console.error(err);
      toast.error('שגיאה ביצירת תמונה');
    }
  }, []);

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
