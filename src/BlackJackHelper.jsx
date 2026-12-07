import React, { useState, useMemo } from "react";

const RANKS = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

function rankValue(rank) {
  if (rank === "A") return 11;
  if (["J", "Q", "K"].includes(rank)) return 10;
  return parseInt(rank, 10);
}

// Evaluate a hand using the best blackjack total.
function evaluateHand(cards) {
  let total = 0;
  let aceCount = 0;

  cards.forEach((card) => {
    if (card === "A") {
      aceCount += 1;
      total += 1; // Count every Ace as 1 first.
    } else {
      total += rankValue(card);
    }
  });

  // Upgrade one Ace from 1 to 11 when it does not bust.
  const usableAce = aceCount > 0 && total + 10 <= 21;
  if (usableAce) total += 10;

  const isBlackjack =
    cards.length === 2 &&
    aceCount === 1 &&
    cards.some((card) => ["10", "J", "Q", "K"].includes(card));

  return { total, usableAce, isBlackjack };
}

function isPair(cards) {
  return cards.length === 2 && rankValue(cards[0]) === rankValue(cards[1]);
}

// Strategy for a 6-deck game: dealer stands on soft 17 (S17),
// double after split (DAS), and no surrender.
function decideActionForHand(cards, dealerUp, rules) {
  if (!dealerUp || cards.length === 0) {
    return { action: "—", reason: "Select a hand and dealer upcard" };
  }

  const dealerVal = rankValue(dealerUp);
  const { total, usableAce, isBlackjack } = evaluateHand(cards);

  if (isBlackjack) {
    return {
      action: "Blackjack",
      reason: "Natural Blackjack! (Payout depends on the table)",
    };
  }

  // Pair strategy. All ten-value cards (10/J/Q/K) count as a pair.
  if (isPair(cards)) {
    const pairValue = rankValue(cards[0]);

    if (pairValue === 11 || pairValue === 8) {
      return { action: "Split", reason: "Always split A,A and 8,8" };
    }

    if (pairValue === 10) {
      return { action: "Stand", reason: "Never split 10-value pairs" };
    }

    if (pairValue === 5) {
      return {
        action: rules.allowDouble && dealerVal <= 9
          ? "Double"
          : "Hit",
        reason: "Never split 5,5; play as hard 10",
      };
    }

    if (pairValue === 2 || pairValue === 3) {
      if (dealerVal >= 2 && dealerVal <= 7) {
        return { action: "Split", reason: "Split 2,2/3,3 vs dealer 2–7" };
      }
      return { action: "Hit", reason: "Do not split 2,2/3,3 vs 8–A" };
    }

    if (pairValue === 4) {
      return { action: "Hit", reason: "Do not split 4,4" };
    }

    if (pairValue === 6) {
      if (dealerVal >= 2 && dealerVal <= 6) {
        return { action: "Split", reason: "Split 6,6 vs dealer 2–6" };
      }
      return { action: "Hit", reason: "Hit 6,6 vs dealer 7–A" };
    }

    if (pairValue === 7) {
      if (dealerVal >= 2 && dealerVal <= 7) {
        return { action: "Split", reason: "Split 7,7 vs dealer 2–7" };
      }
      return { action: "Hit", reason: "Hit 7,7 vs dealer 8–A" };
    }

    if (pairValue === 9) {
      if (
        (dealerVal >= 2 && dealerVal <= 6) ||
        dealerVal === 8 ||
        dealerVal === 9
      ) {
        return { action: "Split", reason: "Split 9,9 vs 2–6 and 8–9" };
      }
      return { action: "Stand", reason: "Stand 9,9 vs 7, 10, or A" };
    }
  }

  // Soft totals: an Ace is currently counted as 11.
  if (usableAce) {
    const doubleOr = (fallback) =>
      rules.allowDouble ? "Double" : fallback;

    if (total <= 17) {
      if ((total === 13 || total === 14) && dealerVal >= 5 && dealerVal <= 6) {
        return {
          action: doubleOr("Hit"),
          reason: `Soft ${total} vs dealer 5–6 -> Double, otherwise Hit`,
        };
      }

      if ((total === 15 || total === 16) && dealerVal >= 4 && dealerVal <= 6) {
        return {
          action: doubleOr("Hit"),
          reason: `Soft ${total} vs dealer 4–6 -> Double, otherwise Hit`,
        };
      }

      if (total === 17 && dealerVal >= 3 && dealerVal <= 6) {
        return {
          action: doubleOr("Hit"),
          reason: "Soft 17 vs dealer 3–6 -> Double, otherwise Hit",
        };
      }

      return {
        action: "Hit",
        reason: `Soft ${total} (17 or less) -> Never Stand`,
      };
    }

    if (total === 18) {
      if (dealerVal >= 3 && dealerVal <= 6) {
        return {
          action: doubleOr("Stand"),
          reason: "Soft 18 vs dealer 3–6 -> Double, otherwise Stand",
        };
      }
      if (dealerVal === 2 || dealerVal === 7 || dealerVal === 8) {
        return { action: "Stand", reason: "Soft 18 vs dealer 2, 7, or 8 -> Stand" };
      }
      return { action: "Hit", reason: "Soft 18 vs dealer 9–A -> Hit" };
    }

    return { action: "Stand", reason: `Soft ${total} -> Stand` };
  }

  // Hard totals: no Ace is being counted as 11.
  if (total <= 8) {
    return { action: "Hit", reason: `Hard ${total} -> Hit` };
  }

  if (total === 9) {
    if (dealerVal >= 3 && dealerVal <= 6 && rules.allowDouble) {
      return { action: "Double", reason: "Hard 9 vs dealer 3–6 -> Double" };
    }
    return { action: "Hit", reason: "Hard 9 -> Hit" };
  }

  if (total === 10) {
    if (dealerVal <= 9 && rules.allowDouble) {
      return { action: "Double", reason: "Hard 10 vs dealer 2–9 -> Double" };
    }
    return { action: "Hit", reason: "Hard 10 vs dealer 10 or A -> Hit" };
  }

  if (total === 11) {
    if (dealerVal !== 11 && rules.allowDouble) {
      return { action: "Double", reason: "Hard 11 -> Double unless dealer shows A" };
    }
    return { action: "Hit", reason: "Hard 11 vs dealer A (or doubling unavailable) -> Hit" };
  }

  if (total === 12) {
    if (dealerVal >= 4 && dealerVal <= 6) {
      return { action: "Stand", reason: "Hard 12 vs dealer 4–6 -> Stand" };
    }
    return { action: "Hit", reason: "Hard 12 vs dealer 2–3 or 7–A -> Hit" };
  }

  if (total >= 13 && total <= 16) {
    if (dealerVal >= 2 && dealerVal <= 6) {
      return { action: "Stand", reason: `Hard ${total} vs dealer 2–6 -> Stand` };
    }
    return { action: "Hit", reason: `Hard ${total} vs dealer 7–A -> Hit` };
  }

  if (total >= 17) {
    return { action: "Stand", reason: `Hard ${total} -> Stand` };
  }

  return { action: "—", reason: "No rule matched" };
}

export default function App() {
  // App-level rules configuration (can be exposed to UI)
  const [rules, setRules] = useState({
    dealerHitsSoft17: false, // false = dealer stands on soft 17 (S17)
    allowDAS: true, // double after split allowed
    allowResplit: true, // allow resplitting up to 4 hands
    splitAcesOnlyOneCard: true,
    allowDouble: true,
  });

  // Hands: array of hands (each hand is array of card ranks). After splitting a hand, we push new hand(s).
  const [hands, setHands] = useState([[]]);
  const [activeHandIndex, setActiveHandIndex] = useState(0);
  const [dealerUp, setDealerUp] = useState(null);

  function addCardToActive(card) {
    setHands((prev) => {
      const clone = prev.map((h) => [...h]);
      // if split Aces only one card and active hand is a splitAce and already has one card, don't allow more
      const active = clone[activeHandIndex];
      // detect split-A limit: if first card was A and rules.splitAcesOnlyOneCard and that hand was created by split
      clone[activeHandIndex] = [...active, card];
      return clone;
    });
  }

  function removeCardFromHand(handIndex, cardIndex) {
    setHands((prev) => {
      const clone = prev.map((h) => [...h]);
      clone[handIndex].splice(cardIndex, 1);
      // if a hand becomes empty and it's not the first hand, remove it
      if (clone[handIndex].length === 0 && clone.length > 1)
        clone.splice(handIndex, 1);
      return clone;
    });
    if (activeHandIndex >= hands.length - 1)
      setActiveHandIndex(Math.max(0, activeHandIndex - 1));
  }

  function resetAll() {
    setHands([[]]);
    setActiveHandIndex(0);
    setDealerUp(null);
  }

  function splitActiveHand() {
    setHands((prev) => {
      const clone = prev.map((h) => [...h]);
      const active = clone[activeHandIndex];
      if (active.length !== 2) return clone; // can only split on 2-card hands
      if (rankValue(active[0]) === rankValue(active[1]) && (clone.length < 4 || rules.allowResplit)) {
        const newHand = [active[1]]; // keep one card in new hand
        clone[activeHandIndex] = [active[0]]; // keep the first card in current hand
        // insert the new hand right after active
        clone.splice(activeHandIndex + 1, 0, newHand);
      }
      return clone;
    });
  }

  // Decide actions for all hands
  const decisions = useMemo(() => {
    return hands.map((hand) =>
      decideActionForHand(hand, dealerUp, {
        ...rules,
        allowDouble: rules.allowDouble,
      })
    );
  }, [hands, dealerUp, rules]);

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-gray-100 flex flex-col items-center p-6 overflow-hidden">
      <div className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-purple-500/30 rounded-full blur-[160px]"></div>
      <div className="absolute top-40 -right-40 w-[400px] h-[400px] bg-blue-500/20 rounded-full blur-[160px]"></div>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-green-500/10 rounded-full blur-[200px]"></div>

      <div className="relative z-10 w-full max-w-5xl rounded-3xl bg-white/10 backdrop-blur-lg border border-white/20 shadow-xl p-8">
        <h1 className="text-3xl font-bold text-yellow-200 mb-4 text-center">
          RDR2 Blackjack Companion
        </h1>
        <p className="text-sm text-gray-300 text-center mb-4">
          6-deck basic strategy: dealer stands on soft 17 (S17), double after split (DAS), no surrender.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="col-span-2">
            <div className="mb-4">
              <div className="text-xs text-gray-400 mb-2">Dealer Upcard</div>
              <div className="flex flex-wrap gap-2">
                {RANKS.map((r) => (
                  <button
                    key={`d-${r}`}
                    className={`px-3 py-2 rounded ${
                      dealerUp === r
                        ? "bg-yellow-400 text-black"
                        : "bg-gray-800 hover:bg-gray-700"
                    }`}
                    onClick={() => setDealerUp(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <div className="text-xs text-gray-400 mb-2">Hands</div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {hands.map((hand, idx) => (
                  <div
                    key={`hand-${idx}`}
                    className={`min-w-[280px] p-3 rounded-xl ${
                      idx === activeHandIndex ? "bg-gray-800" : "bg-gray-700/60"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <div className="text-sm font-semibold">
                        Hand {idx + 1}
                      </div>
                      <div className="text-xs text-gray-400">
                        Total: {evaluateHand(hand).total}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap mb-2">
                      {hand.map((c, i) => (
                        <div
                          key={`h-${idx}-c-${i}`}
                          className="px-3 py-1 rounded bg-green-600 text-black font-semibold cursor-pointer"
                          title="Click to remove"
                          onClick={() => removeCardFromHand(idx, i)}
                        >
                          {c}
                        </div>
                      ))}
                      {hand.length === 0 ? (
                        <div className="text-gray-400 italic">empty</div>
                      ) : null}
                    </div>

                    <div className="flex gap-2">
                      <button
                        className="flex-1 bg-blue-600 rounded py-1 text-sm"
                        onClick={() => setActiveHandIndex(idx)}
                      >
                        Select
                      </button>
                      <button
                        className="flex-1 bg-indigo-600 rounded py-1 text-sm"
                        onClick={() => {
                          setActiveHandIndex(idx);
                          splitActiveHand();
                        }}
                      >
                        Split
                      </button>
                    </div>

                    <div className="mt-2 text-md font-bold text-gray-400">
                      Decision:{" "}
                      <span className="font-semibold text-white">
                        {decisions[idx]?.action}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">
                      {decisions[idx]?.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-4">
              <div className="text-xs text-gray-400 mb-2">
                Add Card to Active Hand
              </div>
              <div className="flex flex-wrap gap-2">
                {RANKS.map((r) => (
                  <button
                    key={`add-${r}`}
                    className="px-3 py-2 rounded bg-gray-800 hover:bg-gray-700"
                    onClick={() => addCardToActive(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                className="bg-red-600 px-4 py-2 rounded"
                onClick={resetAll}
              >
                Reset
              </button>
              <button
                className="bg-yellow-600 px-4 py-2 rounded"
                onClick={() => splitActiveHand()}
              >
                Split Active (if possible)
              </button>
            </div>
          </div>

          <div>
            <div className="bg-gray-800 p-4 rounded-lg mb-4">
              <h3 className="font-semibold mb-2">Table Rules</h3>
              <div className="text-sm space-y-2">
                <div>Decks: 6</div>
                <div>Dealer stands on soft 17 (S17)</div>
                <div>Double after split (DAS): Yes</div>
                <div>Surrender: Not allowed</div>
              </div>

              <div className="text-xs text-gray-400 mt-3">
                Insurance: Not recommended (negative EV)
              </div>
            </div>

            <div className="bg-gray-800 p-4 rounded-lg">
              <h3 className="font-semibold mb-2">Tips</h3>
              <ul className="text-sm list-disc ml-4">
                <li>Natural Blackjack detected and shown per-hand.</li>
                <li>
                  Splitting creates a new hand; play them left-to-right like in
                  casinos.
                </li>
                <li>
                  RDR2 reshuffles frequently — card counting is ineffective
                  in-game.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 text-xs text-gray-400 text-center">
          This app uses 6-deck basic strategy: dealer stands on soft 17 (S17), double after split (DAS), no surrender. It is intended as a companion for RDR2
          story-mode play.
        </div>
      </div>
    </div>
  );
}
