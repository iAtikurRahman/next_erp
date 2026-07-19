import React, { useState, useEffect } from 'react';

// Multi-language number converter - converts TO English
const convertToEnglishNumbers = (input) => {
  if (!input) return '';
  
  const str = String(input);
  const numberMappings = {
    // Arabic-Indic digits
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    // Persian/Farsi digits
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    // Devanagari digits (Hindi, Sanskrit, Marathi, Nepali)
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
    // Bengali digits
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
    // Gujarati digits
    '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4', '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9',
    // Gurmukhi digits (Punjabi)
    '੦': '0', '੧': '1', '੨': '2', '੩': '3', '੪': '4', '੫': '5', '੬': '6', '੭': '7', '੮': '8', '੯': '9',
    // Kannada digits
    '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9',
    // Malayalam digits
    '൦': '0', '൧': '1', '൨': '2', '൩': '3', '൪': '4', '൫': '5', '൬': '6', '൭': '7', '൮': '8', '൯': '9',
    // Tamil digits
    '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4', '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9',
    // Telugu digits
    '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4', '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
    // Thai digits
    '๐': '0', '๑': '1', '๒': '2', '๓': '3', '๔': '4', '๕': '5', '๖': '6', '๗': '7', '๘': '8', '๙': '9',
    // Myanmar digits
    '၀': '0', '၁': '1', '၂': '2', '၃': '3', '၄': '4', '၅': '5', '၆': '6', '၇': '7', '၈': '8', '၉': '9',
    // Khmer digits (Cambodian)
    '០': '0', '១': '1', '២': '2', '៣': '3', '៤': '4', '៥': '5', '៦': '6', '៧': '7', '៨': '8', '៩': '9',
    // Chinese/Japanese full-width digits
    '０': '0', '１': '1', '２': '2', '３': '3', '４': '4', '５': '5', '６': '6', '７': '7', '８': '8', '９': '9'
  };
  
  let result = '';
  for (let char of str) {
    if (numberMappings[char]) {
      result += numberMappings[char];
    } else if (/[0-9]/.test(char)) {
      result += char; // Keep English digits
    } else if (char === '.' || char === '-') {
      result += char; // Keep decimal point and negative sign
    }
    // Skip any other characters (effectively filtering them out)
  }
  
  return result;
};

// Check if a character is a valid number character in any supported language
const isValidNumberChar = (char, enabledLanguages = ['en']) => {
  const allDigitsByLang = {
    'en': ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
    'ar': ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'],
    'fa': ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'],
    'hi': ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'],
    'bn': ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'],
    'gu': ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'],
    'pa': ['੦', '੧', '੨', '੩', '੪', '੫', '੬', '੭', '੮', '੯'],
    'kn': ['೦', '೧', '೨', '೩', '೪', '೫', '೬', '೭', '೮', '೯'],
    'ml': ['൦', '൧', '൨', '൩', '൪', '൫', '൬', '൭', '൮', '൯'],
    'ta': ['௦', '௧', '௨', '௩', '௪', '௫', '௬', '௭', '௮', '௯'],
    'te': ['౦', '౧', '౨', '౩', '౪', '౫', '౬', '౭', '౮', '౯'],
    'th': ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'],
    'my': ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'],
    'km': ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'],
  };
  
  // Always allow decimal point and negative sign
  if (char === '.' || char === '-') return true;
  
  // Check if character is a valid digit in any of the enabled languages
  for (const lang of enabledLanguages) {
    if (allDigitsByLang[lang] && allDigitsByLang[lang].includes(char)) {
      return true;
    }
  }
  
  return false;
};

// Convert English numbers back to original format when initializing from value
const convertFromEnglishToMixed = (englishValue, preferredLanguages = ['en']) => {
  if (!englishValue || preferredLanguages.includes('en')) return englishValue;
  
  // For now, convert to the first preferred language
  // In a real app, you might want to remember user's last used language
  const targetLang = preferredLanguages[0];
  
  const langMappings = {
    'ar': ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'],
    'fa': ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'],
    'hi': ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'],
    'bn': ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'],
    'gu': ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'],
    'pa': ['੦', '੧', '੨', '੩', '੪', '੫', '੬', '੭', '੮', '੯'],
    'kn': ['೦', '೧', '೨', '೩', '೪', '೫', '೬', '೭', '೮', '೯'],
    'ml': ['൦', '൧', '൨', '൩', '൪', '൫', '൬', '൭', '൮', '൯'],
    'ta': ['௦', '௧', '௨', '௩', '௪', '௫', '௬', '௭', '௮', '௯'],
    'te': ['౦', '౧', '౨', '౩', '౪', '౫', '౬', '౭', '౮', '౯'],
    'th': ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'],
    'my': ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'],
    'km': ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'],
  };
  
  const targetDigits = langMappings[targetLang];
  if (!targetDigits) return englishValue;
  
  let result = '';
  for (let char of String(englishValue)) {
    if (/[0-9]/.test(char)) {
      result += targetDigits[parseInt(char)];
    } else {
      result += char;
    }
  }
  
  return result;
};

// Natural Multi-language Number Input Component
const MultiLangNumberInput = ({
  name,
  placeholder,
  value,
  onChange,
  parentClassName = "",
  className = "",
  required = false,
  min,
  max,
  allowDecimals = false,
  allowNegative = false,
  enabledLanguages = ['en', 'bn'], // Languages users can type in
  preferredLanguages = ['en', 'bn'], // Preferred languages for initial display (when loading from value)
  ...otherProps
}) => {
  const [displayValue, setDisplayValue] = useState('');
  const [error, setError] = useState('');

  // Initialize display value when component mounts or value prop changes
  useEffect(() => {
    if (value && value !== '') {
      // Only convert if we have preferred languages other than English
      // and the value is coming from props (initial load)
      const shouldConvert = preferredLanguages.length > 0 && 
                           !preferredLanguages.includes('en') && 
                           /^[0-9.-]+$/.test(String(value)); // Only pure English numbers
      
      if (shouldConvert) {
        const initialDisplay = convertFromEnglishToMixed(String(value), preferredLanguages);
        setDisplayValue(initialDisplay);
      } else {
        setDisplayValue(String(value));
      }
    } else {
      setDisplayValue('');
    }
  }, [value]); // Only depend on value

  const handleInputChange = (e) => {
    const inputValue = e.target.value;
    
    // Filter out invalid characters based on enabled languages
    let filteredValue = '';
    for (let char of inputValue) {
      if (isValidNumberChar(char, enabledLanguages)) {
        // Additional checks for decimal and negative
        if (char === '.' && (!allowDecimals || filteredValue.includes('.'))) {
          continue; // Skip if decimals not allowed or already has decimal
        }
        if (char === '-' && (!allowNegative || filteredValue.length > 0)) {
          continue; // Skip if negative not allowed or not at start
        }
        filteredValue += char;
      }
    }
    
    // Show exactly what user typed (in their chosen language)
    setDisplayValue(filteredValue);
    
    // Convert to English for validation and callback
    const englishValue = convertToEnglishNumbers(filteredValue);
    
    // Validate the converted number
    let isValid = true;
    let errorMsg = '';
    
    if (englishValue) {
      const numValue = parseFloat(englishValue);
      
      if (isNaN(numValue)) {
        isValid = false;
        errorMsg = 'Invalid number format';
      } else {
        // Check min/max constraints
        if (min !== undefined && numValue < min) {
          isValid = false;
          errorMsg = `Value must be at least ${min}`;
        }
        if (max !== undefined && numValue > max) {
          isValid = false;
          errorMsg = `Value must be at most ${max}`;
        }
        
        // Check if it's a whole number when decimals aren't allowed
        if (!allowDecimals && numValue % 1 !== 0) {
          isValid = false;
          errorMsg = 'Decimals are not allowed';
        }
      }
    }
    
    setError(isValid ? '' : errorMsg);
    
    // Create a synthetic event for the onChange callback
    const syntheticEvent = {
      target: {
        name: name,
        value: englishValue,
        type: 'text'
      }
    };
    
    // Call the original onChange with converted value
    if (onChange) {
      onChange(syntheticEvent);
    }
  };

  const handleKeyDown = (e) => {
    // Allow backspace, delete, tab, escape, enter, and arrow keys
    const allowedKeys = [
      'Backspace', 'Delete', 'Tab', 'Escape', 'Enter',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Home', 'End'
    ];
    
    if (allowedKeys.includes(e.key)) {
      return;
    }
    
    // Allow Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X
    if (e.ctrlKey && ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase())) {
      return;
    }
    
    // Check if the pressed key is a valid number character for enabled languages
    if (!isValidNumberChar(e.key, enabledLanguages)) {
      e.preventDefault();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    
    // Filter pasted content based on enabled languages
    let filteredText = '';
    for (let char of pastedText) {
      if (isValidNumberChar(char, enabledLanguages)) {
        filteredText += char;
      }
    }
    
    // Insert at cursor position
    const input = e.target;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const currentValue = displayValue;
    const newValue = currentValue.slice(0, start) + filteredText + currentValue.slice(end);
    
    // Trigger change event with new value
    const syntheticEvent = {
      target: { value: newValue }
    };
    handleInputChange(syntheticEvent);
  };

  return (
    <div className={`${parentClassName} relative`}>
      <input
        type="text"
        name={name}
        placeholder={placeholder}
        value={displayValue}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        className={`${className} ${error ? 'border-red-500' : ''}`}
        required={required}
        autoComplete="off"
        inputMode="numeric"
        {...otherProps}
      />
      
      {error && (
        <div className="absolute top-full left-0 mt-1 text-red-500 text-sm">
          {error}
        </div>
      )}
    </div>
  );
};

// Export both components for backward compatibility
export default MultiLangNumberInput;