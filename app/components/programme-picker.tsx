"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import {
  filterProgrammeOptions,
  type ProgrammeOption,
} from "@/lib/programme-catalogue";
import {
  programmeCategories,
  matchesProgrammeSubjects,
  type ProgrammeCategoryId,
  type ProgrammeSubjectId,
} from "@/lib/programme-taxonomy";

export function ProgrammePicker({
  options,
  value,
  onChange,
  disabled,
  hasSchool,
}: {
  options: ProgrammeOption[];
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  hasSchool: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [category, setCategory] = useState<ProgrammeCategoryId | "">("");
  const [subjects, setSubjects] = useState<ProgrammeSubjectId[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find((p) => p.id === value);
  const filtered = useMemo(
    () =>
      options.filter((p) =>
        matchesProgrammeSubjects(p.subjects || [], category, subjects),
      ),
    [options, category, subjects],
  );
  const searched = filterProgrammeOptions(filtered, query);
  const currentCategory = programmeCategories.find((c) => c.id === category);
  const results: ProgrammeOption[] = [
    ...searched,
    { id: "other", name: "Other · 其他专业（自行填写）" },
  ];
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
        .getElementById(`programme-option-${active}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
    input.current?.focus();
  };
  return (
    <div className="programme-picker" ref={root}>
      <label className="school-picker-label" htmlFor="target-programme">
        目标专业
      </label>
      <fieldset className="programme-filters" disabled={disabled || !hasSchool}>
        <legend className="sr-only">按专业类目筛选</legend>
        <div className="programme-category-buttons" aria-label="专业大类">
          <button
            type="button"
            aria-pressed={!category}
            onClick={() => {
              setCategory("");
              setSubjects([]);
              setActive(0);
            }}
          >
            全部
          </button>
          {programmeCategories.map((c) => (
            <button
              type="button"
              key={c.id}
              aria-pressed={category === c.id}
              onClick={() => {
                setCategory(c.id);
                setSubjects([]);
                setActive(0);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
        {currentCategory && (
          <div className="programme-subject-panel">
            <div className="programme-subject-header">
              <span>{currentCategory.label}细分方向 · 可多选</span>
              {subjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjects([]);
                    setActive(0);
                  }}
                >
                  清除细分筛选
                </button>
              )}
            </div>
            <div className="programme-subject-grid">
              {currentCategory.subjects.map(([id, label]) => {
                const count = options.filter((p) =>
                  p.subjects?.includes(id),
                ).length;
                return (
                  <label
                    key={id}
                    className={count ? "" : "programme-subject-unavailable"}
                  >
                    <input
                      type="checkbox"
                      checked={subjects.includes(id)}
                      disabled={!count}
                      onChange={(event) => {
                        setSubjects((previous) =>
                          event.target.checked
                            ? [...previous, id]
                            : previous.filter((s) => s !== id),
                        );
                        setActive(0);
                      }}
                    />
                    <span>{label}</span>
                    <small>{count}</small>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </fieldset>
      <div className="school-input-wrap">
        <Search size={16} aria-hidden="true" />
        <input
          id="target-programme"
          ref={input}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls="programme-options"
          aria-activedescendant={
            open ? `programme-option-${active}` : undefined
          }
          disabled={disabled || !hasSchool}
          placeholder={
            hasSchool
              ? category
                ? `搜索${currentCategory?.label}专业，或选择 Other 自行填写`
                : "搜索或选择专业，或选择 Other 自行填写"
              : "请先选择学校"
          }
          value={
            open
              ? query
              : selected
                ? [selected.nameZh, selected.name].filter(Boolean).join(" · ")
                : value === "other"
                  ? "Other · 其他专业（自行填写）"
                  : ""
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
            if (e.key === "Escape" || e.key === "Tab") setOpen(false);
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
              if (results[active]) choose(results[active].id);
            }
          }}
        />
        <button
          type="button"
          disabled={disabled || !hasSchool}
          aria-label="展开专业列表"
          onClick={() => {
            setOpen((v) => !v);
            input.current?.focus();
          }}
        >
          <ChevronDown size={15} />
        </button>
      </div>
      {hasSchool && category && (
        <p className="programme-filter-summary" role="status">
          符合筛选的专业 {filtered.length} 个
          {selected &&
            !filtered.some((p) => p.id === selected.id) &&
            " · 已选专业保留，当前筛选仅影响列表"}
        </p>
      )}
      {open && !disabled && hasSchool && (
        <div className="school-options-wrap">
          {searched.length === 0 && (
            <p className="programme-empty-result">
              暂无匹配专业，可调整筛选或选择 Other 自行填写。
            </p>
          )}
          <div
            id="programme-options"
            role="listbox"
            aria-label="专业选项"
            className="school-options"
          >
            {results.map((p, i) => (
              <div
                role="option"
                id={`programme-option-${i}`}
                key={p.id}
                aria-selected={value === p.id}
                className={active === i ? "focused" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(p.id)}
              >
                <span>
                  <strong>{p.nameZh || p.name}</strong>
                  {p.nameZh && <small>{p.name}</small>}
                  {Boolean(p.officialAbbreviations?.length) && (
                    <small className="programme-option-abbreviations">
                      {p.officialAbbreviations!.join(" · ")}
                    </small>
                  )}
                </span>
                {value === p.id && <Check size={14} aria-hidden="true" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
