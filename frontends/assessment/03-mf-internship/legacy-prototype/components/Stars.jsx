// ===================== STARS =====================

function Stars({ rating, total, onRate }) {
  const [hover, setHover] = React.useState(0);
  return (
    <div className="flex items-center gap-2">
      <div className="flex">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onRate && onRate(s)}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(0)}
            className={`text-lg md:text-xl transition-colors ${(hover || rating) >= s ? "text-amber-400" : "text-slate-300"} ${onRate ? "cursor-pointer hover:scale-105" : "cursor-default"}`}
            disabled={!onRate}
          >
            ★
          </button>
        ))}
      </div>
      {rating != null && (
        <span className="text-xs md:text-sm text-slate-500">
          {`${rating} (${total} نظر)`}
        </span>
      )}
    </div>
  );
}
