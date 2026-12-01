import { useState } from "react";
import { getAutocompleteSuggestions } from "../data/exercises";

export default function Autocomplete({ value, onChange, dayName, extraNames = [], autoFocus, placeholder }) {
  const [open, setOpen] = useState(false);
  const suggestions = open ? getAutocompleteSuggestions(value, dayName, extraNames) : [];

  return (
    <div className="autocomplete">
      <input
        className="field"
        value={value}
        placeholder={placeholder || "Exercise name"}
        autoFocus={autoFocus}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {suggestions.length > 0 && !(suggestions.length === 1 && suggestions[0] === value) && (
        <div className="autocomplete-list">
          {suggestions.map((s) => (
            <button
              key={s}
              className="autocomplete-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(s);
                setOpen(false);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
