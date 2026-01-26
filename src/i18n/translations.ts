export type Language = 'he' | 'en' | 'ru' | 'fr' | 'zh';

export interface LanguageInfo {
  code: Language;
  name: string;
  nativeName: string;
  flag: string;
  direction: 'ltr' | 'rtl';
}

export const languages: LanguageInfo[] = [
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', flag: '🇮🇱', direction: 'rtl' },
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸', direction: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', direction: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', direction: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', flag: '🇨🇳', direction: 'ltr' },
];

export const translations: Record<Language, Record<string, string>> = {
  he: {
    // User Selection Screen
    'userSelection.title': 'בחירת משתמש',
    'userSelection.subtitle': 'בחר משתמש קיים או צור משתמש חדש',
    'userSelection.createNew': 'יצירת משתמש חדש',
    'userSelection.guestEntry': 'הכנס כאורח',
    'userSelection.editDetails': 'עריכת פרטים',
    'userSelection.deleteUser': 'מחיקת משתמש',
    'userSelection.deleteConfirmTitle': 'מחיקת משתמש',
    'userSelection.deleteConfirmDescription': 'האם אתה בטוח שברצונך למחוק את {name}? פעולה זו לא ניתנת לביטול.',
    'userSelection.cancel': 'ביטול',
    'userSelection.delete': 'מחק',
    
    // User Form
    'userForm.createTitle': 'יצירת משתמש חדש',
    'userForm.editTitle': 'עריכת פרטי משתמש',
    'userForm.firstName': 'שם פרטי',
    'userForm.lastName': 'שם משפחה',
    'userForm.idNumber': 'מספר תעודת זהות',
    'userForm.phone': 'טלפון',
    'userForm.email': 'אימייל',
    'userForm.address': 'כתובת',
    'userForm.city': 'עיר',
    'userForm.signature': 'חתימה',
    'userForm.addSignature': 'הוסף חתימה',
    'userForm.changeSignature': 'שנה חתימה',
    'userForm.save': 'שמור',
    'userForm.back': 'חזרה',
    
    // File Upload
    'fileUpload.title': 'טעינת PDF',
    'fileUpload.dragAndDrop': 'גרור קובץ PDF לכאן או לחץ לבחירה',
    'fileUpload.selectFile': 'בחר קובץ',
    'fileUpload.changeUser': 'החלף משתמש',
    
    // Toolbar
    'toolbar.select': 'בחירה',
    'toolbar.text': 'טקסט',
    'toolbar.markX': 'סמן X',
    'toolbar.markV': 'סמן V',
    'toolbar.draw': 'ציור',
    'toolbar.signature': 'חתימה',
    'toolbar.fontSize': 'גודל',
    'toolbar.fontSizeLabel': 'גודל פונט',
    'toolbar.markSize': 'גודל',
    'toolbar.markSizeLabel': 'גודל סמן',
    'toolbar.strokeWidth': 'עובי',
    'toolbar.strokeWidthLabel': 'עובי קו',
    'toolbar.useSignature': 'השתמש בחתימה',
    'toolbar.newSignature': 'חתימה חדשה',
    'toolbar.deleteSignature': 'מחק',
    'toolbar.createSignature': 'צור חתימה',
    'toolbar.zoomIn': 'הגדל',
    'toolbar.zoomOut': 'הקטן',
    'toolbar.undo': 'בטל',
    'toolbar.redo': 'חזור',
    'toolbar.download': 'הורדה',
    'toolbar.downloadPDF': 'הורד כ-PDF',
    'toolbar.downloadImage': 'הורד כתמונה',
    'toolbar.clearAll': 'נקה הכל',
    'toolbar.newFile': 'קובץ חדש',
    
    // Auto-fill Dialog
    'autoFill.title': 'מילוי אוטומטי',
    'autoFill.description': 'האם ברצונך למלא את הטופס אוטומטית עם הפרטים השמורים?',
    'autoFill.confirm': 'מלא אוטומטית',
    'autoFill.cancel': 'לא תודה',
    
    // Signature Modal
    'signatureModal.title': 'צור חתימה',
    'signatureModal.draw': 'צייר את החתימה שלך',
    'signatureModal.clear': 'נקה',
    'signatureModal.save': 'שמור חתימה',
    
    // Toast Messages
    'toast.userDeleted': 'המשתמש נמחק',
    'toast.signatureSaved': 'החתימה נשמרה',
    'toast.fieldsDetected': 'זוהו {count} שדות והפרטים מולאו אוטומטית',
    'toast.noFieldsDetected': 'לא זוהו שדות - הפרטים הוצבו במיקום ברירת מחדל',
    'toast.fieldDetectionError': 'שגיאה בזיהוי שדות',
    'toast.preparingPDF': 'מכין PDF להורדה...',
    'toast.pdfDownloaded': 'PDF הורד בהצלחה',
    'toast.pdfError': 'שגיאה ביצירת PDF',
    'toast.preparingImage': 'מכין תמונה להורדה...',
    'toast.imageDownloaded': 'תמונה הורדה בהצלחה',
    'toast.imageError': 'שגיאה ביצירת תמונה',
    'toast.noPDF': 'לא נמצא PDF',
    
    // Language Selection
    'language.title': 'בחר שפה',
    'language.subtitle': 'Select your language',
  },
  
  en: {
    // User Selection Screen
    'userSelection.title': 'Select User',
    'userSelection.subtitle': 'Choose an existing user or create a new one',
    'userSelection.createNew': 'Create New User',
    'userSelection.guestEntry': 'Enter as Guest',
    'userSelection.editDetails': 'Edit Details',
    'userSelection.deleteUser': 'Delete User',
    'userSelection.deleteConfirmTitle': 'Delete User',
    'userSelection.deleteConfirmDescription': 'Are you sure you want to delete {name}? This action cannot be undone.',
    'userSelection.cancel': 'Cancel',
    'userSelection.delete': 'Delete',
    
    // User Form
    'userForm.createTitle': 'Create New User',
    'userForm.editTitle': 'Edit User Details',
    'userForm.firstName': 'First Name',
    'userForm.lastName': 'Last Name',
    'userForm.idNumber': 'ID Number',
    'userForm.phone': 'Phone',
    'userForm.email': 'Email',
    'userForm.address': 'Address',
    'userForm.city': 'City',
    'userForm.signature': 'Signature',
    'userForm.addSignature': 'Add Signature',
    'userForm.changeSignature': 'Change Signature',
    'userForm.save': 'Save',
    'userForm.back': 'Back',
    
    // File Upload
    'fileUpload.title': 'Load PDF',
    'fileUpload.dragAndDrop': 'Drag a PDF file here or click to select',
    'fileUpload.selectFile': 'Select File',
    'fileUpload.changeUser': 'Change User',
    
    // Toolbar
    'toolbar.select': 'Select',
    'toolbar.text': 'Text',
    'toolbar.markX': 'Mark X',
    'toolbar.markV': 'Mark V',
    'toolbar.draw': 'Draw',
    'toolbar.signature': 'Signature',
    'toolbar.fontSize': 'Size',
    'toolbar.fontSizeLabel': 'Font Size',
    'toolbar.markSize': 'Size',
    'toolbar.markSizeLabel': 'Mark Size',
    'toolbar.strokeWidth': 'Width',
    'toolbar.strokeWidthLabel': 'Stroke Width',
    'toolbar.useSignature': 'Use Signature',
    'toolbar.newSignature': 'New Signature',
    'toolbar.deleteSignature': 'Delete',
    'toolbar.createSignature': 'Create Signature',
    'toolbar.zoomIn': 'Zoom In',
    'toolbar.zoomOut': 'Zoom Out',
    'toolbar.undo': 'Undo',
    'toolbar.redo': 'Redo',
    'toolbar.download': 'Download',
    'toolbar.downloadPDF': 'Download as PDF',
    'toolbar.downloadImage': 'Download as Image',
    'toolbar.clearAll': 'Clear All',
    'toolbar.newFile': 'New File',
    
    // Auto-fill Dialog
    'autoFill.title': 'Auto-fill',
    'autoFill.description': 'Would you like to automatically fill the form with your saved details?',
    'autoFill.confirm': 'Auto-fill',
    'autoFill.cancel': 'No Thanks',
    
    // Signature Modal
    'signatureModal.title': 'Create Signature',
    'signatureModal.draw': 'Draw your signature',
    'signatureModal.clear': 'Clear',
    'signatureModal.save': 'Save Signature',
    
    // Toast Messages
    'toast.userDeleted': 'User deleted',
    'toast.signatureSaved': 'Signature saved',
    'toast.fieldsDetected': '{count} fields detected and auto-filled',
    'toast.noFieldsDetected': 'No fields detected - details placed at default position',
    'toast.fieldDetectionError': 'Error detecting fields',
    'toast.preparingPDF': 'Preparing PDF for download...',
    'toast.pdfDownloaded': 'PDF downloaded successfully',
    'toast.pdfError': 'Error creating PDF',
    'toast.preparingImage': 'Preparing image for download...',
    'toast.imageDownloaded': 'Image downloaded successfully',
    'toast.imageError': 'Error creating image',
    'toast.noPDF': 'No PDF found',
    
    // Language Selection
    'language.title': 'Select Language',
    'language.subtitle': 'Choose your preferred language',
  },
  
  ru: {
    // User Selection Screen
    'userSelection.title': 'Выбор пользователя',
    'userSelection.subtitle': 'Выберите существующего пользователя или создайте нового',
    'userSelection.createNew': 'Создать нового пользователя',
    'userSelection.guestEntry': 'Войти как гость',
    'userSelection.editDetails': 'Редактировать',
    'userSelection.deleteUser': 'Удалить пользователя',
    'userSelection.deleteConfirmTitle': 'Удалить пользователя',
    'userSelection.deleteConfirmDescription': 'Вы уверены, что хотите удалить {name}? Это действие нельзя отменить.',
    'userSelection.cancel': 'Отмена',
    'userSelection.delete': 'Удалить',
    
    // User Form
    'userForm.createTitle': 'Создать нового пользователя',
    'userForm.editTitle': 'Редактировать данные пользователя',
    'userForm.firstName': 'Имя',
    'userForm.lastName': 'Фамилия',
    'userForm.idNumber': 'Номер ID',
    'userForm.phone': 'Телефон',
    'userForm.email': 'Эл. почта',
    'userForm.address': 'Адрес',
    'userForm.city': 'Город',
    'userForm.signature': 'Подпись',
    'userForm.addSignature': 'Добавить подпись',
    'userForm.changeSignature': 'Изменить подпись',
    'userForm.save': 'Сохранить',
    'userForm.back': 'Назад',
    
    // File Upload
    'fileUpload.title': 'Загрузить PDF',
    'fileUpload.dragAndDrop': 'Перетащите PDF файл сюда или нажмите для выбора',
    'fileUpload.selectFile': 'Выбрать файл',
    'fileUpload.changeUser': 'Сменить пользователя',
    
    // Toolbar
    'toolbar.select': 'Выбор',
    'toolbar.text': 'Текст',
    'toolbar.markX': 'Отметка X',
    'toolbar.markV': 'Отметка V',
    'toolbar.draw': 'Рисовать',
    'toolbar.signature': 'Подпись',
    'toolbar.fontSize': 'Размер',
    'toolbar.fontSizeLabel': 'Размер шрифта',
    'toolbar.markSize': 'Размер',
    'toolbar.markSizeLabel': 'Размер отметки',
    'toolbar.strokeWidth': 'Толщина',
    'toolbar.strokeWidthLabel': 'Толщина линии',
    'toolbar.useSignature': 'Использовать подпись',
    'toolbar.newSignature': 'Новая подпись',
    'toolbar.deleteSignature': 'Удалить',
    'toolbar.createSignature': 'Создать подпись',
    'toolbar.zoomIn': 'Увеличить',
    'toolbar.zoomOut': 'Уменьшить',
    'toolbar.undo': 'Отменить',
    'toolbar.redo': 'Повторить',
    'toolbar.download': 'Скачать',
    'toolbar.downloadPDF': 'Скачать как PDF',
    'toolbar.downloadImage': 'Скачать как изображение',
    'toolbar.clearAll': 'Очистить всё',
    'toolbar.newFile': 'Новый файл',
    
    // Auto-fill Dialog
    'autoFill.title': 'Автозаполнение',
    'autoFill.description': 'Хотите автоматически заполнить форму сохранёнными данными?',
    'autoFill.confirm': 'Автозаполнение',
    'autoFill.cancel': 'Нет, спасибо',
    
    // Signature Modal
    'signatureModal.title': 'Создать подпись',
    'signatureModal.draw': 'Нарисуйте вашу подпись',
    'signatureModal.clear': 'Очистить',
    'signatureModal.save': 'Сохранить подпись',
    
    // Toast Messages
    'toast.userDeleted': 'Пользователь удалён',
    'toast.signatureSaved': 'Подпись сохранена',
    'toast.fieldsDetected': 'Обнаружено {count} полей и заполнено автоматически',
    'toast.noFieldsDetected': 'Поля не обнаружены - данные размещены в позиции по умолчанию',
    'toast.fieldDetectionError': 'Ошибка обнаружения полей',
    'toast.preparingPDF': 'Подготовка PDF к скачиванию...',
    'toast.pdfDownloaded': 'PDF успешно скачан',
    'toast.pdfError': 'Ошибка создания PDF',
    'toast.preparingImage': 'Подготовка изображения к скачиванию...',
    'toast.imageDownloaded': 'Изображение успешно скачано',
    'toast.imageError': 'Ошибка создания изображения',
    'toast.noPDF': 'PDF не найден',
    
    // Language Selection
    'language.title': 'Выберите язык',
    'language.subtitle': 'Select your language',
  },
  
  fr: {
    // User Selection Screen
    'userSelection.title': 'Sélectionner un utilisateur',
    'userSelection.subtitle': 'Choisissez un utilisateur existant ou créez-en un nouveau',
    'userSelection.createNew': 'Créer un nouvel utilisateur',
    'userSelection.guestEntry': 'Entrer en tant qu\'invité',
    'userSelection.editDetails': 'Modifier les détails',
    'userSelection.deleteUser': 'Supprimer l\'utilisateur',
    'userSelection.deleteConfirmTitle': 'Supprimer l\'utilisateur',
    'userSelection.deleteConfirmDescription': 'Êtes-vous sûr de vouloir supprimer {name}? Cette action est irréversible.',
    'userSelection.cancel': 'Annuler',
    'userSelection.delete': 'Supprimer',
    
    // User Form
    'userForm.createTitle': 'Créer un nouvel utilisateur',
    'userForm.editTitle': 'Modifier les détails de l\'utilisateur',
    'userForm.firstName': 'Prénom',
    'userForm.lastName': 'Nom de famille',
    'userForm.idNumber': 'Numéro d\'identification',
    'userForm.phone': 'Téléphone',
    'userForm.email': 'E-mail',
    'userForm.address': 'Adresse',
    'userForm.city': 'Ville',
    'userForm.signature': 'Signature',
    'userForm.addSignature': 'Ajouter une signature',
    'userForm.changeSignature': 'Modifier la signature',
    'userForm.save': 'Enregistrer',
    'userForm.back': 'Retour',
    
    // File Upload
    'fileUpload.title': 'Charger un PDF',
    'fileUpload.dragAndDrop': 'Glissez un fichier PDF ici ou cliquez pour sélectionner',
    'fileUpload.selectFile': 'Sélectionner un fichier',
    'fileUpload.changeUser': 'Changer d\'utilisateur',
    
    // Toolbar
    'toolbar.select': 'Sélectionner',
    'toolbar.text': 'Texte',
    'toolbar.markX': 'Marque X',
    'toolbar.markV': 'Marque V',
    'toolbar.draw': 'Dessiner',
    'toolbar.signature': 'Signature',
    'toolbar.fontSize': 'Taille',
    'toolbar.fontSizeLabel': 'Taille de police',
    'toolbar.markSize': 'Taille',
    'toolbar.markSizeLabel': 'Taille de marque',
    'toolbar.strokeWidth': 'Épaisseur',
    'toolbar.strokeWidthLabel': 'Épaisseur du trait',
    'toolbar.useSignature': 'Utiliser la signature',
    'toolbar.newSignature': 'Nouvelle signature',
    'toolbar.deleteSignature': 'Supprimer',
    'toolbar.createSignature': 'Créer une signature',
    'toolbar.zoomIn': 'Agrandir',
    'toolbar.zoomOut': 'Réduire',
    'toolbar.undo': 'Annuler',
    'toolbar.redo': 'Rétablir',
    'toolbar.download': 'Télécharger',
    'toolbar.downloadPDF': 'Télécharger en PDF',
    'toolbar.downloadImage': 'Télécharger en image',
    'toolbar.clearAll': 'Tout effacer',
    'toolbar.newFile': 'Nouveau fichier',
    
    // Auto-fill Dialog
    'autoFill.title': 'Remplissage automatique',
    'autoFill.description': 'Voulez-vous remplir automatiquement le formulaire avec vos informations enregistrées?',
    'autoFill.confirm': 'Remplir automatiquement',
    'autoFill.cancel': 'Non merci',
    
    // Signature Modal
    'signatureModal.title': 'Créer une signature',
    'signatureModal.draw': 'Dessinez votre signature',
    'signatureModal.clear': 'Effacer',
    'signatureModal.save': 'Enregistrer la signature',
    
    // Toast Messages
    'toast.userDeleted': 'Utilisateur supprimé',
    'toast.signatureSaved': 'Signature enregistrée',
    'toast.fieldsDetected': '{count} champs détectés et remplis automatiquement',
    'toast.noFieldsDetected': 'Aucun champ détecté - informations placées à la position par défaut',
    'toast.fieldDetectionError': 'Erreur lors de la détection des champs',
    'toast.preparingPDF': 'Préparation du PDF pour le téléchargement...',
    'toast.pdfDownloaded': 'PDF téléchargé avec succès',
    'toast.pdfError': 'Erreur lors de la création du PDF',
    'toast.preparingImage': 'Préparation de l\'image pour le téléchargement...',
    'toast.imageDownloaded': 'Image téléchargée avec succès',
    'toast.imageError': 'Erreur lors de la création de l\'image',
    'toast.noPDF': 'Aucun PDF trouvé',
    
    // Language Selection
    'language.title': 'Sélectionner la langue',
    'language.subtitle': 'Select your language',
  },
  
  zh: {
    // User Selection Screen
    'userSelection.title': '选择用户',
    'userSelection.subtitle': '选择现有用户或创建新用户',
    'userSelection.createNew': '创建新用户',
    'userSelection.guestEntry': '以访客身份进入',
    'userSelection.editDetails': '编辑详情',
    'userSelection.deleteUser': '删除用户',
    'userSelection.deleteConfirmTitle': '删除用户',
    'userSelection.deleteConfirmDescription': '您确定要删除{name}吗？此操作无法撤销。',
    'userSelection.cancel': '取消',
    'userSelection.delete': '删除',
    
    // User Form
    'userForm.createTitle': '创建新用户',
    'userForm.editTitle': '编辑用户详情',
    'userForm.firstName': '名字',
    'userForm.lastName': '姓氏',
    'userForm.idNumber': '身份证号',
    'userForm.phone': '电话',
    'userForm.email': '邮箱',
    'userForm.address': '地址',
    'userForm.city': '城市',
    'userForm.signature': '签名',
    'userForm.addSignature': '添加签名',
    'userForm.changeSignature': '更改签名',
    'userForm.save': '保存',
    'userForm.back': '返回',
    
    // File Upload
    'fileUpload.title': '加载PDF',
    'fileUpload.dragAndDrop': '将PDF文件拖到此处或点击选择',
    'fileUpload.selectFile': '选择文件',
    'fileUpload.changeUser': '切换用户',
    
    // Toolbar
    'toolbar.select': '选择',
    'toolbar.text': '文本',
    'toolbar.markX': '标记X',
    'toolbar.markV': '标记V',
    'toolbar.draw': '绘图',
    'toolbar.signature': '签名',
    'toolbar.fontSize': '大小',
    'toolbar.fontSizeLabel': '字体大小',
    'toolbar.markSize': '大小',
    'toolbar.markSizeLabel': '标记大小',
    'toolbar.strokeWidth': '粗细',
    'toolbar.strokeWidthLabel': '线条粗细',
    'toolbar.useSignature': '使用签名',
    'toolbar.newSignature': '新签名',
    'toolbar.deleteSignature': '删除',
    'toolbar.createSignature': '创建签名',
    'toolbar.zoomIn': '放大',
    'toolbar.zoomOut': '缩小',
    'toolbar.undo': '撤销',
    'toolbar.redo': '重做',
    'toolbar.download': '下载',
    'toolbar.downloadPDF': '下载为PDF',
    'toolbar.downloadImage': '下载为图片',
    'toolbar.clearAll': '全部清除',
    'toolbar.newFile': '新文件',
    
    // Auto-fill Dialog
    'autoFill.title': '自动填充',
    'autoFill.description': '您想用保存的信息自动填写表单吗？',
    'autoFill.confirm': '自动填充',
    'autoFill.cancel': '不用了',
    
    // Signature Modal
    'signatureModal.title': '创建签名',
    'signatureModal.draw': '绘制您的签名',
    'signatureModal.clear': '清除',
    'signatureModal.save': '保存签名',
    
    // Toast Messages
    'toast.userDeleted': '用户已删除',
    'toast.signatureSaved': '签名已保存',
    'toast.fieldsDetected': '检测到{count}个字段并已自动填充',
    'toast.noFieldsDetected': '未检测到字段 - 信息已放置在默认位置',
    'toast.fieldDetectionError': '检测字段时出错',
    'toast.preparingPDF': '正在准备PDF下载...',
    'toast.pdfDownloaded': 'PDF下载成功',
    'toast.pdfError': '创建PDF时出错',
    'toast.preparingImage': '正在准备图片下载...',
    'toast.imageDownloaded': '图片下载成功',
    'toast.imageError': '创建图片时出错',
    'toast.noPDF': '未找到PDF',
    
    // Language Selection
    'language.title': '选择语言',
    'language.subtitle': 'Select your language',
  },
};
