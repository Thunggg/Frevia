import { Fragment } from "react";

type SplitWordsProps = {
  text: string;
  setAriaLabel?: boolean;
};

/**
 * Splits text safely on space boundaries after NFC normalization so Vietnamese
 * stacked diacritics are never clipped or broken mid-cluster.
 */
export function SplitWords({ text, setAriaLabel = true }: SplitWordsProps) {
  const clean = text.normalize("NFC").trim().replace(/\s+/g, " ");
  const words = clean ? clean.split(" ") : [];

  return (
    <>
      {words.map((word, index) => (
        <Fragment key={`${index}-${word}`}>
          <span
            className="word-span"
            aria-hidden={setAriaLabel ? "true" : undefined}
            style={{ "--wd": `${Math.min(index * 34, 480)}ms` } as React.CSSProperties}
          >
            {word}
          </span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}
