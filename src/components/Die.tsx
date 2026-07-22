const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export default function Die({ value }: { value: number }) {
  return (
    <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-amber-400/40 bg-slate-800 text-3xl text-amber-200 shadow-inner">
      {DICE_FACES[value] ?? value}
    </span>
  );
}
