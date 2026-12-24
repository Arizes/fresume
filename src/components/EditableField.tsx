import React, { useEffect, useRef } from 'react';

interface EditableFieldProps {
  value: string;
  onChange: (nextHtml: string) => void;
  onFocusElement?: (el: HTMLElement) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  tag?: 'div' | 'span' | 'p' | 'h1' | 'h2' | 'h3';
  richText?: boolean;
  readOnly?: boolean;
}

/**
 * Chrome can leave the cursor in the field someone typed in before when they tap an empty one next,
 * and then ignores what they type.
 */
const bringCursor = (el: HTMLElement) => {
  const selection = window.getSelection();
  if (!selection || document.activeElement !== el || el.contains(selection.anchorNode)) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
};

export const EditableField: React.FC<EditableFieldProps> = ({
  value,
  onChange,
  onFocusElement,
  placeholder = 'Click to edit...',
  className = '',
  style,
  tag = 'div',
  richText = true,
  readOnly = false,
}) => {
  const ref = useRef<HTMLElement | null>(null);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (readOnly) return;
    const el = ref.current;
    if (!el || isFocusedRef.current) return;
    if (richText) {
      if (el.innerHTML !== value) {
        el.innerHTML = value || '';
      }
    } else {
      if (el.textContent !== value) {
        el.textContent = value || '';
      }
    }
  }, [value, richText, readOnly]);

  const Tag = tag as React.ElementType;

  if (readOnly) {
    if (richText) {
      return (
        <Tag
          className={className}
          style={style}
          dangerouslySetInnerHTML={{ __html: value || '' }}
        />
      );
    }
    return (
      <Tag className={className} style={style}>
        {value || ''}
      </Tag>
    );
  }

  const handleInput = (e: React.FormEvent<HTMLElement>) => {
    const el = e.currentTarget;
    onChange(richText ? el.innerHTML : el.textContent || '');
  };

  const handleFocus = (e: React.FocusEvent<HTMLElement>) => {
    isFocusedRef.current = true;
    const el = e.currentTarget;
    requestAnimationFrame(() => bringCursor(el));
    if (richText && onFocusElement) {
      onFocusElement(e.currentTarget);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLElement>) => {
    isFocusedRef.current = false;
    const el = e.currentTarget;
    onChange(richText ? el.innerHTML : el.textContent || '');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!richText && e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  return (
    <Tag
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      enterKeyHint={richText ? undefined : 'done'}
      className={className}
      style={style}
      onInput={handleInput}
      onFocus={handleFocus}
      onClick={(e: React.MouseEvent<HTMLElement>) => bringCursor(e.currentTarget)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    />
  );
};
