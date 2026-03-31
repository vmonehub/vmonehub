import React, { useRef, useCallback, useState } from 'react';
import { Upload } from 'lucide-react';

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
  disabled: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      setFileName(file.name);
      onFileSelect(file);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };
  
  const handleDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) setIsDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
  }, []);
  
  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (disabled) return;

      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
          const file = files[0];
          if(file.type === 'application/pdf' || file.type.startsWith('image/')) {
            setFileName(file.name);
            onFileSelect(file);
            if (fileInputRef.current) {
                fileInputRef.current.files = files;
            }
          } else {
            alert('Please drop a PDF or Image file.');
          }
      }
  }, [disabled, onFileSelect]);


  return (
    <div
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors duration-300
        ${isDragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-indigo-400'}
        ${disabled ? 'cursor-not-allowed bg-[var(--bg-secondary)]' : ''}
      `}
      onClick={disabled ? undefined : handleClick}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="application/pdf,image/*"
        disabled={disabled}
      />
      <div className="flex flex-col items-center text-[var(--text-secondary)]">
        <Upload className="w-12 h-12 mb-3 text-indigo-400" />
        <p className="font-semibold">
          <span className="text-indigo-600 dark:text-indigo-400">Click to upload</span> or drag and drop
        </p>
        <p className="text-sm">PDF or Image (max 10MB)</p>
        {fileName && (
            <p className="text-sm mt-2 font-medium bg-[var(--bg-tertiary)] px-2 py-1 rounded">
                Selected: {fileName}
            </p>
        )}
      </div>
    </div>
  );
};

export default FileUpload;
