import { useEffect, useRef, useState } from 'react';
import { playFlapClick } from '../services/alerts';

interface SplitFlapCellProps {
  value: string;
  prevValue?: string;
  variant?: 'score' | 'league' | 'status';
  highlight?: 'default' | 'amber' | 'green' | 'muted' | 'winner';
  animate?: boolean;
  animKey?: number;
}

interface FlipState {
  from: string;
  to: string;
  durationMs: number;
  flipId: number;
}

const MAX_SCORE_STEPS = 12;

function getStepDurationMs(totalSteps: number): number {
  if (totalSteps <= 1) return 380;
  if (totalSteps <= 3) return 280;
  if (totalSteps <= 6) return 210;
  return 155;
}

function buildScoreSequence(fromStr: string, toStr: string): string[] {
  const fromNum = Number.parseInt(fromStr, 10);
  const toNum = Number.parseInt(toStr, 10);
  if (!Number.isFinite(fromNum) || !Number.isFinite(toNum) || fromNum === toNum) {
    return [toStr];
  }
  if (toNum < fromNum) {
    return [toStr];
  }
  const diff = toNum - fromNum;
  const start = diff > MAX_SCORE_STEPS ? toNum - MAX_SCORE_STEPS : fromNum + 1;
  const seq: string[] = [];
  for (let n = start; n <= toNum; n += 1) {
    seq.push(String(n));
  }
  return seq;
}

export function SplitFlapCell({
  value,
  prevValue,
  variant = 'score',
  highlight = 'default',
  animate = false,
  animKey,
}: SplitFlapCellProps) {
  const [flip, setFlip] = useState<FlipState | null>(null);
  const [shownValue, setShownValue] = useState<string>(value);
  const prevPropValueRef = useRef<string>(value);
  const lastAnimKeyRef = useRef<number | undefined>(animKey);
  const timerRef = useRef<number | null>(null);
  const flipCounterRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const runSequence = (startDisplay: string, targets: string[]) => {
      clearTimer();
      const stepMs = getStepDurationMs(targets.length);
      let current = startDisplay;
      let idx = 0;

      const step = () => {
        const nextVal = targets[idx];
        flipCounterRef.current += 1;
        playFlapClick();
        setFlip({
          from: current,
          to: nextVal,
          durationMs: stepMs,
          flipId: flipCounterRef.current,
        });
        setShownValue(nextVal);
        current = nextVal;
        idx += 1;

        timerRef.current = window.setTimeout(() => {
          if (idx < targets.length) {
            step();
          } else {
            timerRef.current = null;
            setFlip(null);
          }
        }, stepMs + 24);
      };

      step();
    };

    const animTriggered = Boolean(animate && animKey !== undefined && animKey !== lastAnimKeyRef.current);
    const valueChanged = value !== prevPropValueRef.current;

    if (variant === 'score' && animTriggered) {
      lastAnimKeyRef.current = animKey;
      prevPropValueRef.current = value;
      const startVal = prevValue !== undefined && prevValue !== value ? prevValue : shownValue;
      if (startVal !== value) {
        const targets = buildScoreSequence(startVal, value);
        timerRef.current = window.setTimeout(() => runSequence(startVal, targets), 0);
      } else {
        // Fallback single flip preview for non-changing value (e.g., pregame test)
        timerRef.current = window.setTimeout(() => runSequence(value, [value]), 0);
      }
      return;
    }

    if (variant === 'score' && valueChanged) {
      const startVal = prevValue !== undefined ? prevValue : prevPropValueRef.current;
      prevPropValueRef.current = value;
      const isBothNumeric =
        /^\d+$/.test(startVal.trim()) && /^\d+$/.test(value.trim());
      if (isBothNumeric && Number(value) > Number(startVal)) {
        const targets = buildScoreSequence(startVal, value);
        timerRef.current = window.setTimeout(() => runSequence(startVal, targets), 0);
      } else {
        clearTimer();
        timerRef.current = window.setTimeout(() => {
          setFlip(null);
          setShownValue(value);
        }, 0);
      }
      return;
    }

    if (valueChanged) {
      prevPropValueRef.current = value;
      timerRef.current = window.setTimeout(() => {
        setShownValue(value);
      }, 0);
    }

    if (animKey !== undefined) {
      lastAnimKeyRef.current = animKey;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prevValue, animate, animKey, variant]);

  const classes = [
    'fids-flap',
    `fids-flap--${variant}`,
    highlight !== 'default' ? `fids-flap--${highlight}` : '',
    variant !== 'score' && animate ? 'fids-flap--flipping' : '',
    variant === 'score' ? 'fids-sf' : '',
    flip ? 'fids-sf--active' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (variant !== 'score') {
    return (
      <span key={animate ? animKey : undefined} className={classes}>
        {value}
      </span>
    );
  }

  const staticTop = flip ? flip.to : shownValue;
  const staticBottom = flip ? flip.from : shownValue;

  return (
    <span
      className={classes}
      style={
        flip
          ? ({ '--flap-dur': `${flip.durationMs}ms` } as React.CSSProperties)
          : undefined
      }
      aria-label={value}
    >
      {/* Hidden sizing text ensures tile grows cleanly for 3-digit scores */}
      <span className="fids-sf__sizer" aria-hidden="true">
        {value}
      </span>

      {/* Static top half shows NEXT value */}
      <span className="fids-sf__half fids-sf__half--top" aria-hidden="true">
        <span className="fids-sf__glyph">{staticTop}</span>
      </span>

      {/* Static bottom half shows CURRENT value */}
      <span className="fids-sf__half fids-sf__half--bottom" aria-hidden="true">
        <span className="fids-sf__glyph">{staticBottom}</span>
      </span>

      {/* Animated falling flaps during step transition */}
      {flip && (
        <span key={flip.flipId} className="fids-sf__anim-layer" aria-hidden="true">
          <span className="fids-sf__half fids-sf__half--top fids-sf__flap-top">
            <span className="fids-sf__glyph">{flip.from}</span>
          </span>
          <span className="fids-sf__half fids-sf__half--bottom fids-sf__flap-bottom">
            <span className="fids-sf__glyph">{flip.to}</span>
          </span>
        </span>
      )}

      <span className="fids-sf__hinge" aria-hidden="true" />
    </span>
  );
}
