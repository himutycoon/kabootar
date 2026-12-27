import { useState, useRef, useEffect } from "react";
import { MapPin, CheckCircle, Plus } from "lucide-react";
import { filterFromList, canonicalCity, tidyCityName, stateOf, INDIAN_CITIES, POPULAR_CITIES_TOP } from "../lib/cities";

// City picker covering every state. Suggestions show the state; a town that isn't listed can still
// be used as typed ("Use 'Benipur'"), so nobody is blocked from posting from a small place.
// Pass `cityList` to restrict suggestions/validation to a smaller set (custom entries then aren't allowed).
export default function CityInput({ value, onChange, placeholder, className = "", cityList = null }) {
  const restricted = !!(cityList && cityList.length);
  const list = restricted ? cityList : INDIAN_CITIES;
  const popular = restricted ? cityList.slice(0, 10) : POPULAR_CITIES_TOP;
  const [suggestions, setSuggestions] = useState([]);
  const [open,        setOpen]        = useState(false);
  const [touched,     setTouched]     = useState(false);
  const [pickedCustom, setPickedCustom] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const typed = tidyCityName(value);
  const listed = canonicalCity(value, list);
  const canUseTyped = !restricted && typed.length >= 3 && !listed;
  // A typed place counts only when chosen with "Use …", or when nothing on the list resembles it,
  // so a half-typed "sitam" isn't saved while "Sitamarhi" is right there
  const listMatches = value ? filterFromList(value, list, 1).length > 0 : false;
  const customOk = canUseTyped && (pickedCustom === value || !listMatches);

  const handleChange = (val) => {
    onChange(val);
    setTouched(true);
    setSuggestions(val.trim() ? filterFromList(val, list) : popular);
    setOpen(true);
  };

  const handleFocus = () => {
    setTouched(true);
    setSuggestions(value ? filterFromList(value, list) : popular);
    setOpen(true);
  };

  const handleBlur = () => {
    // Delay so a tap on a suggestion registers first
    setTimeout(() => {
      setOpen(false);
      if (!value) return;
      if (listed) { if (listed !== value) onChange(listed); return; }
      if (customOk) { if (typed !== value) { setPickedCustom(typed); onChange(typed); } return; }
      onChange('');
      setTouched(false);
    }, 180);
  };

  const pick = (city, custom = false) => {
    if (custom) setPickedCustom(city);
    onChange(city);
    setSuggestions([]);
    setOpen(false);
    setTouched(true);
  };

  const valid = !!value && (!!listed || customOk);
  const invalid = touched && value && !valid;
  const showList = open && (suggestions.length > 0 || canUseTyped);

  return (
    <div className={`relative ${className}`} ref={ref}>
      <div className="relative">
        <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
        <input
          className={`input-field pl-8 pr-8 transition-colors ${
            valid   ? 'border-emerald-400 bg-emerald-50/30' :
            invalid ? 'border-red-300' : ''
          }`}
          placeholder={placeholder || "Select city"}
          value={value}
          onChange={e => handleChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={e => {
            if (e.key !== 'Enter') return;
            if (suggestions[0]) { e.preventDefault(); pick(suggestions[0]); }
            else if (canUseTyped) { e.preventDefault(); pick(typed, true); }
          }}
          autoComplete="off"
          enterKeyHint="next"
        />
        {valid && (
          <CheckCircle size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none" />
        )}
      </div>

      {invalid && !open && (
        <p className="text-[13px] text-red-600 mt-1">
          {restricted ? 'Choose a city from the list.' : typed.length < 3 ? 'Type at least 3 letters of the city or town.' : 'Pick a city from the list, or choose “Use” to add it as typed.'}
        </p>
      )}

      {showList && (
        <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-stone-200 rounded-xl shadow-lg overflow-hidden animate-slide-down max-h-60 overflow-y-auto">
          {!value && (
            <li className="px-4 py-1.5 text-[10px] font-bold text-stone-400 uppercase tracking-wide bg-stone-50">
              Popular cities
            </li>
          )}
          {suggestions.map(city => (
            <li key={city}>
              <button
                type="button"
                onMouseDown={() => pick(city)}
                className="w-full text-left px-4 py-2.5 text-sm text-stone-700 hover:bg-orange-50 hover:text-orange-600 flex items-center gap-2 transition-colors"
              >
                <MapPin size={12} className="text-stone-400 shrink-0" />
                <span className="flex-1 min-w-0 truncate">{city}</span>
                {stateOf(city) && <span className="text-[12px] text-stone-400 shrink-0">{stateOf(city)}</span>}
              </button>
            </li>
          ))}
          {canUseTyped && (
            <li className="border-t border-stone-100">
              <button
                type="button"
                onMouseDown={() => pick(typed, true)}
                className="w-full text-left px-4 py-2.5 text-sm text-stone-700 hover:bg-orange-50 flex items-center gap-2 transition-colors"
              >
                <Plus size={13} className="text-orange-500 shrink-0" />
                <span className="flex-1 min-w-0 truncate">Use “<span className="font-semibold">{typed}</span>”</span>
                <span className="text-[12px] text-stone-400 shrink-0">Not listed</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
