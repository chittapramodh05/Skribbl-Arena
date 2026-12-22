interface WordSelectModalProps {
  isDrawer: boolean;
  drawerName: string | null;
  wordOptions: string[];
  timeLeft: number;
  onChoose: (word: string) => void;
}

export function WordSelectModal({
  isDrawer,
  drawerName,
  wordOptions,
  timeLeft,
  onChoose,
}: WordSelectModalProps) {
  return (
    <div className="canvas-overlay">
      <div className="overlay-card word-select-card">
        {isDrawer ? (
          <>
            <div className="overlay-pill">Pick a word • {timeLeft}s</div>
            <h2>Choose what to draw!</h2>
            <div className="word-options-grid">
              {wordOptions.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="word-option-btn"
                  onClick={() => onChoose(word)}
                >
                  {word}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="overlay-pill">{timeLeft}s</div>
            <h2>{drawerName || 'Drawer'} is choosing a word…</h2>
            <p className="overlay-sub">Get ready to guess as fast as you can!</p>
          </>
        )}
      </div>
    </div>
  );
}
