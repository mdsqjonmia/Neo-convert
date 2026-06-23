export type ActiveTab = 'image-pdf' | 'text-pdf' | 'text-image' | 'history' | 'cloud';

export type FileFormat = 'JPG' | 'PNG' | 'WEBP' | 'PDF';

export interface ConverterFile {
  id: string;
  name: string;
  size: number;
  type: string;
  dataUrl: string; // Base64 or local blob URL
  dimensions?: {
    width: number;
    height: number;
  };
  hash: string; // Used for duplicate checking
}

export interface ConversionSettings {
  format: FileFormat;
  quality: number; // 0.1 to 1.0
  resizeWidth?: number;
  resizeHeight?: number;
  keepAspectRatio: boolean;
  password?: string; // For PDFs
  customMaxSizeBytes?: number; // Target file size restriction
  colorMode?: 'original' | 'grayscale' | 'contrast' | 'sepia';
}

export interface ProcessedResult {
  id: string;
  originalName: string;
  originalSize: number;
  newName: string;
  newSize: number;
  format: FileFormat;
  dataUrl: string;
  timestamp: string;
  status: 'success' | 'failed';
  error?: string;
  isDuplicate?: boolean;
}

export interface TextTemplate {
  text: string;
  textColor: string;
  bgColor: string;
  fontSize: number;
  fontFamily: 'Inter' | 'Space Grotesk' | 'JetBrains Mono' | 'Georgia' | 'Arial';
  textAlign: 'left' | 'center' | 'right';
  padding: number;
  borderRadius: number;
  shadow: boolean;
  gradient?: {
    from: string;
    to: string;
    direction: 'to-r' | 'to-b' | 'to-tr' | 'to-br';
  };
}

export interface CloudBackupItem {
  id: string;
  fileName: string;
  fileSize: number;
  format: FileFormat;
  timestamp: string;
  dataUrl: string; // Saved in cloud
}

export interface CloudBackupState {
  isLoggedIn: boolean;
  username: string;
  lastBackupTime?: string;
  autoBackupEnabled: boolean;
  savedItems: CloudBackupItem[];
}
