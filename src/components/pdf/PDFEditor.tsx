import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { FileUpload } from './FileUpload';
import { PDFViewer } from './PDFViewer';
import { Toolbar } from './Toolbar';
import { SignatureModal } from './SignatureModal';
import { LoadingScreen } from './LoadingScreen';
import { SplashScreen } from './SplashScreen';
import { FileNameDialog } from './FileNameDialog';
import { UserSelectionScreen } from '@/components/user/UserSelectionScreen';
import { UserDetailsForm } from '@/components/user/UserDetailsForm';
import { AutoFillDialog } from '@/components/user/AutoFillDialog';
import { LanguageSelectionScreen } from '@/components/LanguageSelectionScreen';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useToolSettings } from '@/hooks/useToolSettings';
import { useSavedSignature } from '@/hooks/useSavedSignature';
import { useUsers } from '@/hooks/useUsers';
import { useAIFieldDetection } from '@/hooks/useAIFieldDetection';
import { useLanguage } from '@/i18n/LanguageContext';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import { toast } from 'sonner';
import { downloadPDF, downloadImage } from '@/utils/fileDownload';
import type { UserProfile } from '@/types/user';

type Screen = 'splash' | 'language' | 'user-selection' | 'user-form' | 'file-upload' | 'editor';
type ZoomMode = 'fit-width' | 'fit-page' | 'actual';

const MIN_SCALE = 0.25;
const MAX_SCALE = 3;

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

export function PDFEditor() {
  const { isLanguageSelected, t } = useLanguage();
  const [screen, setScreen] = useState<Screen>('splash');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  // When language is selected, move to user selection screen
  useEffect(() => {
    if (isLanguageSelected && screen === 'language') {
      setScreen('user-selection');
    }
  }, [isLanguageSelected, screen]);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [showAutoFillDialog, setShowAutoFillDialog] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  
  const [file, setFile] = useState<File | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [fitScales, setFitScales] = useState({ fitWidth: 1, fitPage: 1 });
  const [userZoomFactor, setUserZoomFactor] = useState(1);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [pendingSignaturePos, setPendingSignaturePos] = useState<{x: number, y: number} | null>(null);
  const signatureImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  
  // File name dialog state
  const [fileNameDialogOpen, setFileNameDialogOpen] = useState(false);
  const [pendingDownloadType, setPendingDownloadType] = useState<'pdf' | 'image' | null>(null);
  const pendingBlobRef = useRef<Blob | null>(null);

  const { users, addUser, updateUser, deleteUser, canAddMore } = useUsers();
  const { annotations, selectedId, setSelectedId, addAnnotation, updateAnnotation, removeAnnotation, clearAll, undo, redo, canUndo, canRedo } = useAnnotations();
  const { activeTool, setActiveTool, settings, updateSetting } = useToolSettings();
  const { savedSignature, saveSignature, deleteSignature, hasSignature } = useSavedSignature();
  const { detectFields, isDetecting } = useAIFieldDetection();
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const computeFitScales = useCallback((pageWidth: number, pageHeight: number) => {
    const viewportWidth = Math.max(320, window.innerWidth - 48);
    const viewportHeight = Math.max(240, window.innerHeight * 0.7);

    const fitWidth = clampScale((viewportWidth / pageWidth) * 0.98);
    const fitPage = clampScale(Math.min(viewportWidth / pageWidth, viewportHeight / pageHeight) * 0.98);

    return { fitWidth, fitPage };
  }, []);

  const getBaseScaleForMode = useCallback((mode: ZoomMode) => {
    if (mode === 'fit-page') return fitScales.fitPage;
    if (mode === 'fit-width') return fitScales.fitWidth;
    return 1;
  }, [fitScales]);

  const scale = clampScale(getBaseScaleForMode(zoomMode) * userZoomFactor);

  const handleSplashComplete = useCallback(() => {
    // After splash, check if language is selected
    if (isLanguageSelected) {
      setScreen('user-selection');
    } else {
      setScreen('language');
    }
  }, [isLanguageSelected]);

  const handleSelectUser = useCallback((user: UserProfile) => {
    setIsGuest(false);
    setSelectedUser(user);
    setScreen('file-upload');
  }, []);

  const handleGuestEntry = useCallback(() => {
    setIsGuest(true);
    setSelectedUser(null);
    setScreen('file-upload');
  }, []);

  const handleCreateUser = useCallback(() => {
    setEditingUser(null);
    setScreen('user-form');
  }, []);

  const handleEditUser = useCallback((user: UserProfile) => {
    setEditingUser(user);
    setScreen('user-form');
  }, []);

  const handleSaveUser = useCallback((data: Omit<UserProfile, 'id' | 'createdAt'>) => {
    if (editingUser) {
      updateUser(editingUser.id, data);
    } else {
      addUser(data);
    }
    setEditingUser(null);
    setScreen('user-selection');
  }, [editingUser, addUser, updateUser]);

  const handleDeleteUser = useCallback((userId: string) => {
    deleteUser(userId);
    if (selectedUser?.id === userId) {
      setSelectedUser(null);
    }
    toast.success('המשתמש נמחק');
  }, [deleteUser, selectedUser]);

  const handleFileSelect = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    
    // Load PDF and store reference for text extraction
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      pdfDocRef.current = pdfDoc;

      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 1 });
      setFitScales(computeFitScales(firstViewport.width, firstViewport.height));
      setZoomMode('fit-width');
      setUserZoomFactor(1);
    } catch (err) {
      console.error('Error loading PDF:', err);
    }
    
    // Go directly to editor (auto-fill removed)
    setScreen('editor');
  }, [computeFitScales]);

  const handleAutoFillConfirm = useCallback(async () => {
    if (!selectedUser || !pdfDocRef.current) {
      setShowAutoFillDialog(false);
      setScreen('editor');
      return;
    }

    try {
      // Extract text from first page
      const page = await pdfDocRef.current.getPage(1);
      const textContent = await page.getTextContent();
      const pdfText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      
      const viewport = page.getViewport({ scale: 1 });
      const pageWidth = viewport.width;
      const pageHeight = viewport.height;

      // Use AI to detect fields
      const detection = await detectFields(pdfText, pageWidth, pageHeight);
      
      setShowAutoFillDialog(false);
      setScreen('editor');

      if (detection && detection.fields.length > 0) {
        // Map user data to field types
        const userDataMap: Record<string, string> = {
          firstName: selectedUser.firstName,
          lastName: selectedUser.lastName,
          idNumber: selectedUser.idNumber || '',
          phone: selectedUser.phone || '',
          email: selectedUser.email || '', // Always English
          address: selectedUser.address || '',
          city: selectedUser.city || '',
        };

        // Add annotations at detected positions
        detection.fields.forEach((field) => {
          const value = userDataMap[field.fieldType];
          if (value) {
            addAnnotation({
              id: crypto.randomUUID(),
              type: 'text',
              x: field.x,
              y: field.y,
              content: value,
              fontSize: settings.fontSize,
              color: '#000000',
              pageIndex: 1,
            });
          }
        });

        // Add signature at detected signature area
        if (detection.signatureArea && selectedUser.signature) {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'signature',
            x: detection.signatureArea.x,
            y: detection.signatureArea.y,
            dataUrl: selectedUser.signature,
            width: 150,
            height: 60,
            pageIndex: 1,
          });
        }

        toast.success(`זוהו ${detection.fields.length} שדות והפרטים מולאו אוטומטית`);
      } else {
        // Fallback: place fields in default positions
        const baseY = 50;
        const lineHeight = 30;
        let yPos = baseY;

        const fieldsToAdd = [
          { value: `${selectedUser.firstName} ${selectedUser.lastName}` },
          { value: selectedUser.idNumber },
          { value: selectedUser.phone },
          { value: selectedUser.email },
          { value: `${selectedUser.address}, ${selectedUser.city}` },
        ].filter(f => f.value && f.value.trim() && f.value !== ', ');

        fieldsToAdd.forEach((field) => {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'text',
            x: 50,
            y: yPos,
            content: field.value,
            fontSize: settings.fontSize,
            color: '#000000',
            pageIndex: 1,
          });
          yPos += lineHeight;
        });

        if (selectedUser.signature) {
          addAnnotation({
            id: crypto.randomUUID(),
            type: 'signature',
            x: 50,
            y: yPos + 20,
            dataUrl: selectedUser.signature,
            width: 150,
            height: 60,
            pageIndex: 1,
          });
        }

        toast.info('לא זוהו שדות - הפרטים הוצבו במיקום ברירת מחדל');
      }
    } catch (err) {
      console.error('Auto-fill error:', err);
      setShowAutoFillDialog(false);
      setScreen('editor');
      toast.error('שגיאה בזיהוי שדות');
    }
  }, [selectedUser, detectFields, addAnnotation, settings.fontSize]);

  const handleAutoFillCancel = useCallback(() => {
    setShowAutoFillDialog(false);
    setScreen('editor');
  }, []);

  const handlePlaceSignature = useCallback((x: number, y: number) => {
    // First try to use user's saved signature
    if (selectedUser?.signature) {
      addAnnotation({
        id: crypto.randomUUID(),
        type: 'signature',
        x,
        y,
        dataUrl: selectedUser.signature,
        width: 150,
        height: 60,
        pageIndex: currentPage,
      });
    } else if (hasSignature && savedSignature) {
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
  }, [selectedUser, hasSignature, savedSignature, addAnnotation, currentPage]);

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

  // Helper function to preload signature and image annotations
  const preloadSignatureImages = useCallback(async () => {
    const imageAnnotations = annotations.filter(a => a.type === 'signature' || a.type === 'image');
    const promises = imageAnnotations.map(async (ann) => {
      if ((ann.type === 'signature' || ann.type === 'image') && !signatureImagesRef.current.has(ann.id)) {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            signatureImagesRef.current.set(ann.id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = (ann as any).dataUrl;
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
          ctx.fillText(line, ann.x * outputScale, (ann.y + 5 + i * ann.fontSize * 1.2) * outputScale);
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
      } else if (ann.type === 'signature' || ann.type === 'image') {
        const img = signatureImagesRef.current.get(ann.id);
        if (img) {
          const rotation = ann.type === 'image' ? (ann.rotation || 0) : 0;
          if (rotation !== 0) {
            ctx.save();
            const cx = (ann.x + ann.width / 2) * outputScale;
            const cy = (ann.y + ann.height / 2) * outputScale;
            ctx.translate(cx, cy);
            ctx.rotate((rotation * Math.PI) / 180);
            ctx.drawImage(
              img,
              (-ann.width / 2) * outputScale,
              (-ann.height / 2) * outputScale,
              ann.width * outputScale,
              ann.height * outputScale
            );
            ctx.restore();
          } else {
            ctx.drawImage(
              img,
              ann.x * outputScale,
              ann.y * outputScale,
              ann.width * outputScale,
              ann.height * outputScale
            );
          }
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
      await preloadSignatureImages();
      
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      
      const firstPage = await pdfDoc.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 2 });
      
      const pdf = new jsPDF({
        orientation: firstViewport.width > firstViewport.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [firstViewport.width, firstViewport.height],
      });
      
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        if (pageNum > 1) {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2 });
          pdf.addPage([viewport.width, viewport.height]);
        }
        
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2 });
        
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d')!;
        
        await page.render({
          canvasContext: ctx,
          viewport: viewport,
        }).promise;
        
        const pageAnnotations = annotations.filter(a => a.pageIndex === pageNum);
        renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
        
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(imgData, 'JPEG', 0, 0, viewport.width, viewport.height);
      }
      
      const pdfBlob = pdf.output('blob');
      
      // Store blob and open file name dialog
      pendingBlobRef.current = pdfBlob;
      setPendingDownloadType('pdf');
      setFileNameDialogOpen(true);
      
    } catch (err) {
      console.error('Download PDF error:', err);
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
      await preloadSignatureImages();
      
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: 2 });
      
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      
      await page.render({
        canvasContext: ctx,
        viewport: viewport,
      }).promise;
      
      const pageAnnotations = annotations.filter(a => a.pageIndex === currentPage);
      renderAnnotationsToCanvas(ctx, pageAnnotations, 2);
      
      const imageBlob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => resolve(blob!), 'image/png');
      });
      
      // Store blob and open file name dialog
      pendingBlobRef.current = imageBlob;
      setPendingDownloadType('image');
      setFileNameDialogOpen(true);
      
    } catch (err) {
      console.error('Download image error:', err);
      toast.error('שגיאה ביצירת תמונה');
    }
  }, [file, currentPage, annotations, preloadSignatureImages, renderAnnotationsToCanvas]);

  const handleFileNameConfirm = useCallback(async (fileName: string) => {
    console.log('[FileNameConfirm] Called with fileName:', fileName);
    console.log('[FileNameConfirm] pendingBlobRef.current:', pendingBlobRef.current);
    console.log('[FileNameConfirm] pendingDownloadType:', pendingDownloadType);
    
    if (!pendingBlobRef.current || !pendingDownloadType) {
      console.error('[FileNameConfirm] Missing blob or type!');
      toast.error('שגיאה - נא לנסות שוב');
      return;
    }
    
    const blob = pendingBlobRef.current;
    const type = pendingDownloadType;
    
    console.log('[FileNameConfirm] Starting download, blob size:', blob.size, 'type:', type);
    
    const result = type === 'pdf' 
      ? await downloadPDF(blob, fileName)
      : await downloadImage(blob, fileName);
    
    console.log('[FileNameConfirm] Download result:', result);
    
    // Clear pending state AFTER download
    pendingBlobRef.current = null;
    setPendingDownloadType(null);
    
    if (result.success) {
      if (result.method === 'capacitor-filesystem') {
        toast.success(type === 'pdf' ? 'PDF נשמר בהצלחה בתיקיית המסמכים' : 'תמונה נשמרה בהצלחה בתיקיית המסמכים');
      } else if (result.method === 'web-share') {
        toast.success(type === 'pdf' ? 'PDF שותף בהצלחה' : 'תמונה שותפה בהצלחה');
      } else {
        toast.success(type === 'pdf' ? 'PDF הוכן בהצלחה' : 'תמונה הוכנה בהצלחה');
      }
    } else {
      toast.error(type === 'pdf' ? 'שגיאה בשמירת PDF' : 'שגיאה בשמירת תמונה');
    }
  }, [pendingDownloadType]);

  const handleAddImage = useCallback((dataUrl: string, width: number, height: number) => {
    addAnnotation({
      id: crypto.randomUUID(),
      type: 'image',
      x: 50,
      y: 100,
      dataUrl,
      width,
      height,
      pageIndex: currentPage,
    });
    setActiveTool('select');
    toast.success('תמונה נוספה');
  }, [addAnnotation, currentPage, setActiveTool]);

  const handleMergeFile = useCallback(async (mergeFile: File) => {
    if (!file) return;
    try {
      toast.info('ממזג קבצים...');
      
      // Load the merge PDF to get its page count
      const arrayBuffer = await mergeFile.arrayBuffer();
      const mergePdfDoc = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;

      // We'll use PDF-lib or jsPDF to merge - but since we only have jsPDF,
      // we render both PDFs to images and combine into a new PDF
      const originalBuffer = await file.arrayBuffer();
      const originalPdfDoc = await pdfjsLib.getDocument({
        data: originalBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        useSystemFonts: true,
        disableFontFace: true,
      }).promise;

      const renderScale = 2; // High-res rendering for quality

      // Get first page dimensions to initialize jsPDF correctly
      const firstOrigPage = await originalPdfDoc.getPage(1);
      const firstVpBase = firstOrigPage.getViewport({ scale: 1 });
      const firstVpHi = firstOrigPage.getViewport({ scale: renderScale });

      const pdf = new jsPDF({
        orientation: firstVpBase.width > firstVpBase.height ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [firstVpBase.width, firstVpBase.height],
      });

      // Render first page at high res
      const firstCanvas = document.createElement('canvas');
      firstCanvas.width = firstVpHi.width;
      firstCanvas.height = firstVpHi.height;
      const firstCtx = firstCanvas.getContext('2d')!;
      await firstOrigPage.render({ canvasContext: firstCtx, viewport: firstVpHi }).promise;
      pdf.addImage(firstCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, firstVpBase.width, firstVpBase.height);

      // Render remaining original pages
      for (let i = 2; i <= originalPdfDoc.numPages; i++) {
        const page = await originalPdfDoc.getPage(i);
        const vpBase = page.getViewport({ scale: 1 });
        const vpHi = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = vpHi.width;
        canvas.height = vpHi.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vpHi }).promise;
        pdf.addPage([vpBase.width, vpBase.height]);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, vpBase.width, vpBase.height);
      }

      // Render merge pages
      for (let i = 1; i <= mergePdfDoc.numPages; i++) {
        const page = await mergePdfDoc.getPage(i);
        const vpBase = page.getViewport({ scale: 1 });
        const vpHi = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = vpHi.width;
        canvas.height = vpHi.height;
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvasContext: ctx, viewport: vpHi }).promise;
        pdf.addPage([vpBase.width, vpBase.height]);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, vpBase.width, vpBase.height);
      }

      // Convert merged PDF to blob and then to File
      const mergedBlob = pdf.output('blob');
      const mergedFile = new File([mergedBlob], 'merged.pdf', { type: 'application/pdf' });
      
      // Reset and load merged file
      clearAll();
      signatureImagesRef.current.clear();
      setFile(mergedFile);
      setCurrentPage(1);
      setFitScales(computeFitScales(firstVpBase.width, firstVpBase.height));
      setZoomMode('fit-width');
      setUserZoomFactor(1);
      
      toast.success(`מוזג בהצלחה! ${originalPdfDoc.numPages + mergePdfDoc.numPages} עמודים`);
    } catch (err) {
      console.error('Merge error:', err);
      toast.error('שגיאה במיזוג קבצים');
    }
  }, [file, clearAll, computeFitScales]);

  const [showNewFileConfirm, setShowNewFileConfirm] = useState(false);

  const handleNewFile = useCallback(() => {
    setShowNewFileConfirm(true);
  }, []);

  const confirmNewFile = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    setFitScales({ fitWidth: 1, fitPage: 1 });
    setZoomMode('fit-width');
    setUserZoomFactor(1);
    clearAll();
    signatureImagesRef.current.clear();
    setScreen('file-upload');
    setShowNewFileConfirm(false);
  }, [clearAll]);

  const handleBackToUsers = useCallback(() => {
    setFile(null);
    setCurrentPage(1);
    setTotalPages(0);
    setFitScales({ fitWidth: 1, fitPage: 1 });
    setZoomMode('fit-width');
    setUserZoomFactor(1);
    clearAll();
    signatureImagesRef.current.clear();
    setSelectedUser(null);
    setScreen('user-selection');
  }, [clearAll]);

  const handleZoomModeChange = useCallback((mode: ZoomMode) => {
    setZoomMode(mode);
    setUserZoomFactor(1);
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    const targetScale = clampScale(scale + delta);
    const base = getBaseScaleForMode(zoomMode);
    setUserZoomFactor(targetScale / base);
  }, [scale, getBaseScaleForMode, zoomMode]);

  const handleScaleChange = useCallback((nextScale: number) => {
    const clamped = clampScale(nextScale);
    const base = getBaseScaleForMode(zoomMode);
    setUserZoomFactor(clamped / base);
  }, [getBaseScaleForMode, zoomMode]);

  // Render based on current screen
  if (screen === 'splash') {
    return <SplashScreen onComplete={handleSplashComplete} duration={2500} />;
  }

  if (screen === 'language' || !isLanguageSelected) {
    return <LanguageSelectionScreen />;
  }

  if (screen === 'user-selection') {
    return (
      <UserSelectionScreen
        users={users}
        onSelectUser={handleSelectUser}
        onCreateUser={handleCreateUser}
        onEditUser={handleEditUser}
        onDeleteUser={handleDeleteUser}
        onGuestEntry={handleGuestEntry}
        canAddMore={canAddMore}
      />
    );
  }

  if (screen === 'user-form') {
    return (
      <UserDetailsForm
        user={editingUser}
        onSave={handleSaveUser}
        onBack={() => setScreen('user-selection')}
        isEditing={!!editingUser}
      />
    );
  }

  if (screen === 'file-upload' || !file) {
    return (
      <>
        <FileUpload onFileSelect={handleFileSelect} onBack={handleBackToUsers} />
        {isDetecting && (
          <LoadingScreen 
            message="מזהה שדות במסמך..." 
            subMessage="ממלא פרטים אוטומטית"
          />
        )}
        <AutoFillDialog
          isOpen={showAutoFillDialog && !isDetecting}
          user={selectedUser}
          onConfirm={handleAutoFillConfirm}
          onCancel={handleAutoFillCancel}
          isLoading={isDetecting}
        />
      </>
    );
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
        hasSignature={hasSignature || !!selectedUser?.signature}
        onUseSignature={() => {}}
        onCreateSignature={() => setSignatureModalOpen(true)}
        onDeleteSignature={() => { deleteSignature(); toast.success('החתימה נמחקה'); }}
        onDownloadPDF={handleDownloadPDF}
        onDownloadImage={handleDownloadImage}
        onClearAll={() => { clearAll(); toast.success('כל ההערות נמחקו'); }}
        scale={scale}
        zoomPercent={Math.round(userZoomFactor * 100)}
        zoomMode={zoomMode}
        onZoomModeChange={handleZoomModeChange}
        onZoomIn={() => handleZoomStep(0.25)}
        onZoomOut={() => handleZoomStep(-0.25)}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onNewFile={handleNewFile}
        onAddImage={handleAddImage}
        onMergeFile={handleMergeFile}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <PDFViewer
        file={file}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        totalPages={totalPages}
        onTotalPagesChange={setTotalPages}
        scale={scale}
        onScaleChange={handleScaleChange}
        annotations={annotations}
        onAnnotationAdd={addAnnotation}
        onAnnotationUpdate={updateAnnotation}
        onAnnotationRemove={removeAnnotation}
        selectedId={selectedId}
        onSelect={setSelectedId}
        activeTool={activeTool}
        toolSettings={settings}
        onPlaceSignature={handlePlaceSignature}
        currentUser={selectedUser}
      />

      <SignatureModal
        isOpen={signatureModalOpen}
        onClose={() => setSignatureModalOpen(false)}
        onSave={handleSaveSignature}
      />

      <FileNameDialog
        open={fileNameDialogOpen}
        onOpenChange={setFileNameDialogOpen}
        defaultFileName="מסמך"
        fileExtension={pendingDownloadType === 'pdf' ? 'pdf' : 'png'}
        onConfirm={handleFileNameConfirm}
        title={pendingDownloadType === 'pdf' ? 'בחר שם ל-PDF' : 'בחר שם לתמונה'}
      />

      <AlertDialog open={showNewFileConfirm} onOpenChange={setShowNewFileConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>פתיחת קובץ חדש</AlertDialogTitle>
            <AlertDialogDescription>
              כל העבודה הנוכחית תימחק. האם להמשיך?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction onClick={confirmNewFile}>כן, המשך</AlertDialogAction>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
