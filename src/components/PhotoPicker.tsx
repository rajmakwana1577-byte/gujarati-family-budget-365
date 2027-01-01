import React, { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { compressImageFile } from '../utils/image';
import { useBudget } from '../context/BudgetContext';

interface PhotoPickerProps {
  label?: string;
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  maxDimension?: number;
}

export const PhotoPicker: React.FC<PhotoPickerProps> = ({
  label = 'બિલનો ફોટો (વૈકલ્પિક)',
  value,
  onChange,
  maxDimension = 960,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useBudget();
  const [loading, setLoading] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setLoading(true);
    try {
      const compressed = await compressImageFile(file, maxDimension, 0.78);
      onChange(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ફોટો અપલોડ કરવામાં ભૂલ આવી.', 'error');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="form-group">
      <span className="form-label">{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {value && (
          <img
            src={value}
            alt="અપલોડ કરેલ ફોટો"
            style={{
              width: 56,
              height: 56,
              borderRadius: 12,
              objectFit: 'cover',
              border: '1px solid var(--border-strong)',
              flexShrink: 0,
            }}
          />
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
        >
          <Camera size={16} />
          <span>{loading ? 'પ્રોસેસ થઈ રહ્યું છે...' : value ? 'ફોટો બદલો' : 'ફોટો ઉમેરો'}</span>
        </button>
        {value && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onChange(undefined)}
            aria-label="ફોટો દૂર કરો"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
};
