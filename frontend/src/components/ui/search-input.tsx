"use client";

import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";

type SearchInputProps = {
  placeholder: string;
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (query: string) => void;
};

export function SearchInput({
  placeholder,
  value,
  onChange,
  onSearch,
}: SearchInputProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState("");
  const query = value ?? uncontrolledValue;

  function handleChange(nextValue: string) {
    if (value === undefined) {
      setUncontrolledValue(nextValue);
    }
    onChange?.(nextValue);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch?.(query.trim());
  }

  return (
    <form className="search-form" onSubmit={handleSubmit} role="search">
      <Search aria-hidden="true" className="search-icon" size={16} />
      <input
        aria-label={placeholder}
        autoComplete="off"
        className="search-field"
        onChange={(event) => handleChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={query}
      />
    </form>
  );
}
