/**
 * A text of the privacy policy's kind (`frontend/locales/privacy.ts`): paragraphs split by a blank line, a paragraph of
 * `- ` lines is a list, other line breaks kept. The app's /privacy page reads the same way.
 */
export function DocBody({ value }: { value: string }) {
  return (
    <>
      {value.split("\n\n").map((block, i) =>
        block.startsWith("- ") ? (
          <ul key={i}>
            {block.split("\n").map((line) => (
              <li key={line}>{line.replace(/^- /, "")}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {block.split("\n").map((line, j) => (
              <span key={j} className="line">
                {line}
              </span>
            ))}
          </p>
        ),
      )}
    </>
  );
}
