import { useState, useRef, useEffect } from 'react';
import { ArrowRight, ArrowLeft, Save, Trash2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { useLanguage } from '@/i18n/LanguageContext';
import type { UserProfile, CustomField } from '@/types/user';
import { toast } from 'sonner';

interface UserDetailsFormProps {
  user?: UserProfile | null;
  onSave: (data: Omit<UserProfile, 'id' | 'createdAt'>) => void;
  onBack: () => void;
  isEditing?: boolean;
}

export function UserDetailsForm({
  user,
  onSave,
  onBack,
  isEditing = false,
}: UserDetailsFormProps) {
  const { t, direction } = useLanguage();
  const BackArrow = direction === 'rtl' ? ArrowRight : ArrowLeft;
  
  const [formData, setFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    idNumber: user?.idNumber || '',
    phone: user?.phone || '',
    email: user?.email || '',
    address: user?.address || '',
    city: user?.city || '',
  });
  const [customFields, setCustomFields] = useState<CustomField[]>(user?.customFields || []);
  const [signature, setSignature] = useState<string | null>(user?.signature || null);
  const [isDrawing, setIsDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // HiDPI support
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    // Clear canvas with transparent background
    ctx.clearRect(0, 0, rect.width, rect.height);

    // If there's an existing signature, draw it
    if (signature) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = signature;
    }
  }, []);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAddCustomField = () => {
    const newField: CustomField = {
      id: crypto.randomUUID(),
      label: '',
      value: '',
    };
    setCustomFields(prev => [...prev, newField]);
  };

  const handleUpdateCustomField = (id: string, key: 'label' | 'value', value: string) => {
    setCustomFields(prev => 
      prev.map(field => 
        field.id === id ? { ...field, [key]: value } : field
      )
    );
  };

  const handleRemoveCustomField = (id: string) => {
    setCustomFields(prev => prev.filter(field => field.id !== id));
  };

  const getCanvasCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    
    const canvas = canvasRef.current;
    if (canvas) {
      setSignature(canvas.toDataURL('image/png'));
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    // Clear with transparent background
    ctx.clearRect(0, 0, rect.width, rect.height);
    setSignature(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      toast.error(t('userForm.firstName') + ' / ' + t('userForm.lastName'));
      return;
    }

    // Filter out empty custom fields
    const validCustomFields = customFields.filter(
      field => field.label.trim() && field.value.trim()
    );

    onSave({
      ...formData,
      customFields: validCustomFields,
      signature,
    });
    toast.success(isEditing ? t('toast.userUpdated') : t('toast.userCreated'));
  };

  const fields = [
    { key: 'firstName', labelKey: 'userForm.firstName', type: 'text', required: true },
    { key: 'lastName', labelKey: 'userForm.lastName', type: 'text', required: true },
    { key: 'idNumber', labelKey: 'userForm.idNumber', type: 'text' },
    { key: 'phone', labelKey: 'userForm.phone', type: 'tel' },
    { key: 'email', labelKey: 'userForm.email', type: 'email' },
    { key: 'address', labelKey: 'userForm.address', type: 'text' },
    { key: 'city', labelKey: 'userForm.city', type: 'text' },
  ];

  return (
    <div className="min-h-screen bg-background p-4 pb-24">
      <div className="max-w-md mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <BackArrow className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold text-foreground">
            {isEditing ? t('userForm.editTitle') : t('userForm.createTitle')}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {fields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={field.key}>
                {t(field.labelKey)}
                {field.required && <span className="text-destructive mx-1">*</span>}
              </Label>
              <Input
                id={field.key}
                type={field.type}
                value={formData[field.key as keyof typeof formData]}
                onChange={(e) => handleChange(field.key, e.target.value)}
                dir="auto"
              />
            </div>
          ))}

          {/* Custom Fields Section */}
          <div className="space-y-3 pt-4 border-t">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">{t('userForm.customFields')}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomField}
                className="gap-1"
              >
                <Plus className="w-4 h-4" />
                {t('userForm.addField')}
              </Button>
            </div>
            
            {customFields.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-2">
                {t('userForm.noCustomFields')}
              </p>
            )}

            {customFields.map((field) => (
              <div key={field.id} className="flex gap-2 items-start">
                <div className="flex-1 space-y-1">
                  <Input
                    placeholder={t('userForm.fieldName')}
                    value={field.label}
                    onChange={(e) => handleUpdateCustomField(field.id, 'label', e.target.value)}
                    dir="auto"
                    className="text-sm"
                  />
                  <Input
                    placeholder={t('userForm.fieldValue')}
                    value={field.value}
                    onChange={(e) => handleUpdateCustomField(field.id, 'value', e.target.value)}
                    dir="auto"
                    className="text-sm"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRemoveCustomField(field.id)}
                  className="shrink-0 text-destructive hover:text-destructive"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label>{t('userForm.signature')}</Label>
            <Card className="p-0 overflow-hidden">
              <canvas
                ref={canvasRef}
                className="w-full h-32 cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
            </Card>
            <p className="text-xs text-muted-foreground text-center">
              {t('signatureModal.draw')}
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            {signature && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={clearSignature}
                className="gap-1"
              >
                <Trash2 className="w-4 h-4" />
                {t('signatureModal.clear')}
              </Button>
            )}
            <Button type="submit" className="flex-1">
              <Save className="w-4 h-4 mx-2" />
              {t('userForm.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}