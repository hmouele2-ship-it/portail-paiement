const segmentPattern = /(\[\[[\s\S]+?\]\]|\{\{[\s\S]+?\}\})/g;

type HighlightedTextProps = {
  text: string;
  className?: string;
};

function HighlightedText({ text, className = '' }: HighlightedTextProps) {
  return (
    <p className={`whitespace-pre-line ${className}`}>
      {text.split(segmentPattern).map((part, index) => {
        if (part.startsWith('[[') && part.endsWith(']]')) {
          return <span key={index} className="font-semibold text-[#d92662]">{part.slice(2, -2)}</span>;
        }
        if (part.startsWith('{{') && part.endsWith('}}')) {
          return <span key={index} className="font-semibold text-[#ff7ca5]">{part.slice(2, -2)}</span>;
        }
        return part;
      })}
    </p>
  );
}

export default HighlightedText;
