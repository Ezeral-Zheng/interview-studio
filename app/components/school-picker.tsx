"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  filterSchools,
  schoolRegions,
  type School,
  type SchoolRegion,
} from "@/lib/schools";
export function SchoolPicker({
  school,
  onChange,
  disabled,
}: {
  school?: School;
  onChange: (school?: School) => void;
  disabled: boolean;
}) {
  const [region, setRegion] = useState<SchoolRegion | "">(""),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const results = filterSchools(region, query);
  useEffect(() => {
    if (school && region && school.region !== region) setRegion(school.region);
  }, [school?.id]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  useEffect(() => {
    if (open)
      document
        .getElementById(`school-option-${active}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  const choose = (value: School) => {
    onChange(value);
    setOpen(false);
    setQuery("");
    input.current?.focus();
  };
  return (
    <div className="school-picker" ref={root}>
      <fieldset className="school-regions" disabled={disabled}>
        <legend>地区</legend>
        <div>
          {[{ id: "", label: "全部" }, ...schoolRegions].map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={region === r.id}
              onClick={() => {
                const next = r.id as SchoolRegion | "";
                setRegion(next);
                setQuery("");
                setActive(0);
                setOpen(false);
                if (school && next && school.region !== next)
                  onChange(undefined);
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="school-picker-label" htmlFor="target-school">
        目标学校
      </label>
      <div className="school-input-wrap">
        <Search size={16} />
        <input
          id="target-school"
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls="school-options"
          aria-activedescendant={
            open && results[active] ? `school-option-${active}` : undefined
          }
          disabled={disabled}
          autoComplete="off"
          placeholder="搜索或选择学校（支持中英文）"
          value={
            open ? query : school ? `${school.nameZh} · ${school.name}` : ""
          }
          onFocus={() => {
            setQuery("");
            setActive(0);
          }}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              return;
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!open) {
                setOpen(true);
                setActive(0);
              } else
                setActive((i) =>
                  Math.max(
                    0,
                    Math.min(
                      results.length - 1,
                      i + (e.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
            }
            if (e.key === "Enter" && open) {
              e.preventDefault();
              if (results[active]) choose(results[active]);
            }
            if (e.key === "Tab") setOpen(false);
          }}
        />
        {school ? (
          <button
            type="button"
            disabled={disabled}
            aria-label="清除学校"
            onClick={() => {
              onChange(undefined);
              setQuery("");
              setOpen(true);
              input.current?.focus();
            }}
          >
            <X size={15} />
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            aria-label="展开学校列表"
            onClick={() => {
              setOpen((v) => !v);
              input.current?.focus();
            }}
          >
            <ChevronDown size={15} />
          </button>
        )}
      </div>
      {open && (
        <div className="school-options-wrap">
          <div className="school-options-meta">
            {results.length} 所学校 · 按 QS 排名排序
          </div>
          <div
            id="school-options"
            role="listbox"
            aria-label="学校选项"
            className="school-options"
          >
            {results.map((s, i) => (
              <div
                role="option"
                id={`school-option-${i}`}
                aria-selected={school?.id === s.id}
                key={s.id}
                className={active === i ? "focused" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(s)}
              >
                <span>
                  <strong>{s.nameZh}</strong>
                  <small>{s.name}</small>
                </span>
                <span className="school-option-rank">
                  {s.top200 ? `#${s.rank}` : "补充学校"}
                  {school?.id === s.id && <Check size={14} />}
                </span>
              </div>
            ))}
            {!results.length && (
              <p className="school-no-results">
                没有匹配的学校，请更换关键词或地区。
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
