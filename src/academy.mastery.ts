// Chapter 3, Class Mastery: one short track per class, each taught by a Xomu of that class in its
// own voice. Meet shows the signature move working with a gated walkthrough, Use it asks for it
// in a fight with the foe's next move shown, and Master is a puzzle whose three-star line needs
// it. Our lesson checker searches every line of each lesson to confirm that; the tests here
// hold the result. Ids are stored with progress: never rename one that has shipped.
import type { ClassTrack, ClassicInput, ClassicLesson, FoeMove } from './academy';
import { ARCHETYPES, type ArchetypeId } from './species';

const M = (slot: number, pivotTo?: number): ClassicInput => (pivotTo === undefined ? { type: 'move', slot } : { type: 'move', slot, pivotTo });
const G: ClassicInput = { type: 'guard' };
const SW = (to: number): ClassicInput => ({ type: 'switch', to });
const R = (to: number): ClassicInput => ({ type: 'replace', to });
/// a foe pattern repeated to cover the whole lesson
const loop = (...p: FoeMove[]): FoeMove[] => Array.from({ length: 12 }, (_, i) => p[i % p.length]);

export const TRACKS: ClassTrack[] = [
  { cls: 'dragon', name: 'Long', els: ['fire'], signature: 'sig_dragon', blurb: 'Roars for Energy and power, then spends both.' },
  { cls: 'tiger', name: 'Sable', els: ['metal'], signature: 'sig_tiger', blurb: 'Pounces on whoever just swapped in.' },
  { cls: 'turtle', name: 'Master Bao', els: ['earth'], signature: 'sig_turtle', blurb: 'Guards again and again, and sends blows back.' },
  { cls: 'crane', name: 'Hac', els: ['wind'], signature: 'sig_crane', blurb: 'Heals the whole team, bench and all.' },
  { cls: 'fox', name: 'Ho Ly', els: ['fire'], signature: 'sig_fox', blurb: 'Turns a Strike back on the striker.' },
  { cls: 'serpent', name: 'Naga', els: ['poison'], signature: 'sig_serpent', blurb: 'Poisons, then waits while it works.' },
  { cls: 'ape', name: 'Kip', els: ['thunder'], signature: 'sig_ape', blurb: 'Hits, then hands the fight to a teammate.' },
  { cls: 'eagle', name: 'Aquila', els: ['wind'], signature: 'sig_eagle', blurb: 'Dives first, before anyone else can move.' },
  { cls: 'toad', name: 'Uncle Coc', els: ['water'], signature: 'sig_toad', blurb: 'Swallows the hit it is weakest to.' },
  { cls: 'deer', name: 'Willow', els: ['wood'], signature: 'sig_deer', blurb: 'Heals big and outlasts.' },
  { cls: 'beetle', name: 'Anvil', els: ['metal'], signature: 'sig_beetle', blurb: 'Breaks Guards and shields alike.' },
  { cls: 'koi', name: 'Ripple', els: ['water'], signature: 'sig_koi', blurb: 'Saves up, then evolves for good.' },
  { cls: 'rat', name: 'Ty', els: ['water'], signature: 'sig_rat', blurb: 'Quick nibbles that pay double Energy.' },
  { cls: 'buffalo', name: 'Old Suu', els: ['earth'], signature: 'sig_buffalo', blurb: 'Breaks through and toughens up.' },
  { cls: 'cat', name: 'Mao', els: ['dark'], signature: 'sig_cat', blurb: 'Shakes off status and shields up.' },
  { cls: 'horse', name: 'Gale', els: ['fire'], signature: 'sig_horse', blurb: 'Charges first, then stays faster.' },
  { cls: 'goat', name: 'Granite', els: ['earth'], signature: 'sig_goat', blurb: 'Rams the foe out and drags the weak one in.' },
  { cls: 'rooster', name: 'Flare', els: ['fire'], signature: 'sig_rooster', blurb: 'Crows at dawn: free Energy and speed.' },
  { cls: 'dog', name: 'Rivet', els: ['metal'], signature: 'sig_dog', blurb: 'Digs in and patches up the pack.' },
  { cls: 'boar', name: 'Bristle', els: ['fire'], signature: 'sig_boar', blurb: 'Charges straight through shields.' },
];

const TIER = ['', 'Meet', 'Use it', 'Master'] as const;
type Draft = Omit<ClassicLesson, 'kind' | 'id' | 'chapter' | 'order' | 'track' | 'tier' | 'concept'> & { concept?: string };

/// fills in a lesson's place on its class track
function lesson(cls: ArchetypeId, tier: 1 | 2 | 3, d: Draft): ClassicLesson {
  const i = ARCHETYPES.findIndex((a) => a.id === cls);
  return { kind: 'classic', id: `mastery-${cls}-${tier}`, chapter: 'mastery', order: i * 3 + tier, track: cls, tier, concept: d.concept ?? TIER[tier], maxTurns: 10, ...d };
}

export const MASTERY: ClassicLesson[] = [
  // ---------- Dragon: Dragon's Roar ----------
  lesson('dragon', 1, {
    seed: 3101, title: 'Meet the Dragon', concept: "Dragon's Roar: Energy and power",
    blurb: 'Long roars, then spends it all on one huge hit.',
    mine: [{ cls: 'dragon', els: ['fire'], moves: ['fire_strike', 'fire_ult', 'sig_dragon'], name: 'Long', khi: 3 }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike'], name: 'Training Ram', hp: 0.7 }],
    foe: { script: loop('earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: "I'm Long, a Dragon. Dragons do a bit of everything, but my Roar is what makes me dangerous.", spot: 'hud:me' },
      { turn: 1, text: 'Phoenix Nova costs 4 and I only have 3. Roar costs 1 and gives back 2, so I end on 4.', spot: 'energy' },
      { turn: 1, text: "Roar also lifts my attack by 20% for three turns. Let me roar.", spot: 'move:sig_dragon', gate: { type: 'move', move: 'sig_dragon' } },
      { turn: 2, text: 'Four Energy and a raised attack. Now spend it all on Phoenix Nova.', spot: 'move:fire_ult', gate: { type: 'move', move: 'fire_ult' } },
    ],
    solution: [M(2), M(1)],
    outro: 'Roar first, then hit while the roar still rings. One move gave me Energy and power at once.',
  }),
  lesson('dragon', 2, {
    seed: 3102, title: 'Roar on Their Guard', concept: 'A Guard turn is a free Roar',
    blurb: 'Striking into a Guard does nothing. Roaring into one does a lot.',
    mine: [{ cls: 'dragon', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_dragon'], name: 'Long', khi: 2 }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Shellback', hp: 0.85, khi: 0 }],
    foe: { script: ['guard', 'earth_strike', 'guard', 'earth_strike', 'guard', 'earth_tech', 'guard', 'earth_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: 'Shellback guards every other turn. A Strike into a Guard is wasted, and it hands them 2 Energy.', spot: 'intent' },
      { turn: 1, text: 'Roar is not a Strike, so a Guard cannot stop it. Use their Guard turns to roar, and hit when they drop it.' },
    ],
    solution: [M(2), M(1), M(2), M(1)],
    outro: 'A wasted turn for them, a free roar for me. Look for turns where attacking is pointless and power up instead.',
  }),
  lesson('dragon', 3, {
    seed: 3103, title: 'Dragon Trial', concept: 'Count to Phoenix Nova',
    blurb: 'A full-HP Bruiser and four turns. Only one plan gets there.',
    mine: [{ cls: 'dragon', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_ult', 'sig_dragon'], name: 'Long', hp: 0.6 }],
    foes: [{ cls: 'buffalo', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Ironhide', khi: 0, hp: 0.8 }],
    foe: { script: ['guard', 'earth_strike', 'guard', 'earth_strike', 'guard', 'earth_tech', 'guard', 'earth_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'Hint: Phoenix Nova needs 4 Energy and a roaring Dragon behind it. Their Guard turns are the safest time to roar.', spot: 'move:sig_dragon' },
    ],
    solution: [M(3), G, M(3), M(2)],
    outro: 'Roar, build, roar again, then one blow that ends it. Patience, then fire: that is a Dragon.',
  }),

  // ---------- Tiger: Pounce ----------
  lesson('tiger', 1, {
    seed: 3201, title: 'Meet the Tiger', concept: 'Pounce: x1.6 on a fresh swap',
    blurb: 'Sable waits for the foe to swap, then pounces on the newcomer.',
    mine: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike', 'sig_tiger'], name: 'Sable' }],
    foes: [
      { cls: 'deer', els: ['wood'], moves: ['wood_strike'], name: 'Sapling', hp: 0.5 },
      { cls: 'crane', els: ['fire'], moves: ['fire_strike'], name: 'Cinderwing', hp: 0.6 },
    ],
    foe: { script: [{ switch: 1 }, 'wood_strike', 'wood_strike', 'fire_strike', 'fire_strike', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Sable. Tigers are assassins: we hit hardest at the moment a foe is most exposed.", spot: 'hud:me' },
      { turn: 1, text: 'Look: they are about to swap. Swaps happen before any attack, so my hit lands on whoever comes in.', spot: 'intent' },
      { turn: 1, text: 'Pounce deals x1.6 to a Xomu that swapped in this turn. Pounce now.', spot: 'move:sig_tiger', gate: { type: 'move', move: 'sig_tiger' } },
      { turn: 2, text: 'Caught them stepping in. Finish the job.', spot: 'hud:foe' },
    ],
    solution: [M(1), M(0), M(0)],
    outro: 'A swap is a promise: someone new is about to stand in front of me. Pounce on that promise.',
  }),
  lesson('tiger', 2, {
    seed: 3202, title: 'Catch the Swap', concept: 'Save Energy for the swap',
    blurb: 'They will swap out of the bad matchup. Be ready when they do.',
    mine: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_tiger'], name: 'Sable' }],
    foes: [
      { cls: 'ape', els: ['wood'], moves: ['wood_strike'], name: 'Bramble', hp: 0.8 },
      { cls: 'buffalo', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Kiln', hp: 0.4 },
    ],
    foe: { script: ['wood_strike', { switch: 1 }, 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Kiln is Fire and shrugs off my Metal. Pounce is neutral, and on a swap it hits harder than anything I have.', spot: 'move:sig_tiger' },
    ],
    solution: [M(0), M(2), M(0)],
    outro: 'Keep one Energy for the Pounce and the swap becomes their worst turn.',
  }),
  lesson('tiger', 3, {
    seed: 3203, title: 'Tiger Trial', concept: 'Two swaps, two pounces',
    blurb: 'They will dance between two Xomu. Make every step cost them.',
    mine: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_tiger'], name: 'Sable' }],
    foes: [
      { cls: 'turtle', els: ['fire'], moves: ['fire_strike'], name: 'Furnace', hp: 0.3 },
      { cls: 'goat', els: ['fire'], moves: ['fire_strike'], name: 'Brazier', hp: 0.8 },
    ],
    foe: { script: [{ switch: 1 }, 'fire_strike', { switch: 0 }, 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.4 }],
    coach: [
      { turn: 1, text: 'Hint: Pounce costs 1. Count your Energy so you have it on both swap turns.', spot: 'energy' },
    ],
    solution: [M(2), M(0), M(2), M(0)],
    outro: 'Every swap they made walked into my claws. You read them like a Tiger.',
  }),

  // ---------- Tortoise: Aegis Shell ----------
  lesson('turtle', 1, {
    seed: 3301, title: 'Meet the Tortoise', concept: 'Aegis Shell: a Guard you can repeat',
    blurb: 'Master Bao blocks, blocks again, and stores up Energy.',
    mine: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_ult', 'sig_turtle'], name: 'Master Bao', khi: 0 }],
    foes: [{ cls: 'tiger', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Riptooth', hp: 0.45, khi: 4 }],
    foe: { script: ['water_tech', 'water_tech', 'water_strike', 'water_strike', 'water_strike', 'water_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.9 }],
    coach: [
      { turn: 1, text: 'Hello again, it is Master Bao. As a Tortoise, my Aegis Shell is a Guard I may use as often as I like.', spot: 'hud:me' },
      { turn: 1, text: 'Riptooth is about to Strike with Riptide. Shell up: I block it, gain 2 Energy and send 30% of the blow back.', spot: 'move:sig_turtle', gate: { type: 'move', move: 'sig_turtle' } },
      { turn: 2, text: 'A normal Guard cannot be used twice in a row. My shell can. Another Strike is coming: shell again.', spot: 'move:sig_turtle', gate: { type: 'move', move: 'sig_turtle' } },
      { turn: 3, text: 'Four Energy from two blocks, and Riptooth is hurt by its own blows. Bring the mountain down.', spot: 'move:earth_ult', gate: { type: 'move', move: 'earth_ult' } },
    ],
    solution: [M(2), M(2), M(1)],
    outro: 'Block, block, and the foe pays for every blow. A wall that hits back is still a wall.',
  }),
  lesson('turtle', 2, {
    seed: 3302, title: 'Wall and Wait', concept: 'Shell the Strikes, not the Breaks',
    blurb: 'A Break smashes any Guard, my shell too. Shell only the Strikes.',
    mine: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'earth_ult', 'sig_turtle'], name: 'Master Bao' }],
    foes: [{ cls: 'eagle', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_break'], name: 'Stormclaw', khi: 4 }],
    foe: { script: ['fire_tech', 'fire_strike', 'fire_break', 'fire_strike', 'fire_tech', 'fire_strike', 'fire_break', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.8 }],
    coach: [
      { turn: 1, text: 'Watch the intent each turn. Shell the Strikes. When a Break is coming, hit first: an attack that lands before a Break cuts it in half.', spot: 'intent' },
    ],
    solution: [M(3), M(3), M(2)],
    outro: 'Shell the Strikes, strike the Breaks. Patience turned their attacks into my Energy.',
  }),
  lesson('turtle', 3, {
    seed: 3303, title: 'Tortoise Trial', concept: 'Win with their own blows',
    blurb: 'My attack is low. Their attacks are not. Use them.',
    mine: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_break', 'sig_turtle'], name: 'Master Bao', hp: 0.6 }],
    foes: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_ult'], name: 'Blazetusk', hp: 0.7, khi: 4 }],
    foe: { script: ['fire_ult', 'fire_strike', 'guard', 'fire_tech', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.3 }],
    coach: [
      { turn: 1, text: 'Hint: my shell sends back 30% of what it blocks, even from an Ultimate. Big blows make big reflections.', spot: 'move:sig_turtle' },
    ],
    solution: [M(2), M(2), M(1)],
    outro: 'They swung hard and lost to their own strength. That is the Tortoise way.',
  }),

  // ---------- Crane: Crane Dance ----------
  lesson('crane', 1, {
    seed: 3401, title: 'Meet the Crane', concept: 'Crane Dance heals the whole team',
    blurb: 'Hac dances, and everyone on the team feels it, even on the bench.',
    mine: [
      { cls: 'crane', els: ['wind'], moves: ['wind_strike', 'sig_crane'], name: 'Hac', khi: 2, hp: 0.6 },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember', hp: 0.5 },
    ],
    foes: [{ cls: 'goat', els: ['metal'], moves: ['metal_strike'], name: 'Iron Ram', hp: 0.45 }],
    foe: { script: loop('metal_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.45 }],
    coach: [
      { turn: 1, text: "I'm Hac. Cranes are support: I make the whole team stronger, not just myself.", spot: 'hud:me' },
      { turn: 1, text: 'Crane Dance costs 2 and heals every Xomu on my team by 15% of their max HP, even Ember on the bench. Dance.', spot: 'move:sig_crane', gate: { type: 'move', move: 'sig_crane' } },
      { turn: 2, text: 'Ember is healed and ready. Wind feeds Fire, so Ember comes in with +1 Energy. Swap to Ember.', spot: 'bench:1', gate: { type: 'switch', to: 1 } },
      { turn: 3, text: 'Fire beats Metal. Ember has the Energy for Blazing Slash.', spot: 'move:fire_tech', gate: { type: 'move', move: 'fire_tech' } },
    ],
    solution: [M(1), SW(1), M(1)],
    outro: 'One dance, two Xomu healed. A Crane sees the whole team, not just the one on the field.',
  }),
  lesson('crane', 2, {
    seed: 3402, title: 'Heal the Bench', concept: 'Team HP counts the bench too',
    blurb: 'Three hurt Xomu and one Crane. The last star counts the whole team.',
    mine: [
      { cls: 'crane', els: ['wind'], moves: ['wind_strike', 'wind_tech', 'sig_crane'], name: 'Hac', hp: 0.7, khi: 2 },
      { cls: 'beetle', els: ['crystal'], moves: ['crystal_strike', 'crystal_tech'], name: 'Prism', hp: 0.5, khi: 2 },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember', hp: 0.4 },
    ],
    foes: [{ cls: 'deer', els: ['ice'], moves: ['ice_strike', 'ice_tech'], name: 'Frostbuck', hp: 0.3 }],
    foe: { script: loop('ice_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.55 }],
    coach: [
      { turn: 1, text: 'Prism and Ember are hurt on the bench. One dance heals all three of us, and the last star counts everyone.', spot: 'move:sig_crane' },
    ],
    solution: [M(2), G, M(1)],
    outro: 'Nobody on the bench got a turn, and they still ended stronger. Support wins fights it barely touches.',
  }),
  lesson('crane', 3, {
    seed: 3403, title: 'Crane Trial', concept: 'Keep everyone standing',
    blurb: 'Both of us are hurt and the foe hits hard. Nobody falls.',
    mine: [
      { cls: 'crane', els: ['wind'], moves: ['wind_strike', 'wind_tech', 'sig_crane'], name: 'Hac', hp: 0.4, khi: 1 },
      { cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Ember', hp: 0.2 },
    ],
    foes: [{ cls: 'buffalo', els: ['crystal'], moves: ['crystal_strike', 'crystal_tech'], name: 'Quartzhorn', hp: 0.7, khi: 1 }],
    foe: { script: loop('crystal_strike', 'crystal_strike', 'crystal_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: a Guard pays 2 Energy and my dance costs 2. Ember is the one who can win this, once it is healthy.', spot: 'bench:1' },
    ],
    solution: [G, M(2), G, SW(1), M(1)],
    outro: 'Nobody fell, and the one who finished it was the one you healed. That is a Crane Master.',
  }),

  // ---------- Ape: Hit & Run ----------
  lesson('ape', 1, {
    seed: 3701, title: 'Meet the Ape', concept: 'Hit & Run: strike, then swap',
    blurb: 'Kip lands a hit and tags out before the counter-punch.',
    mine: [
      { cls: 'ape', els: ['thunder'], moves: ['thunder_strike', 'sig_ape'], name: 'Kip', hp: 0.5 },
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Willow' },
    ],
    foes: [{ cls: 'boar', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Mudslide', khi: 2, hp: 0.6 }],
    foe: { script: ['earth_tech', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: "I'm Kip. Apes are pivots: we hit and leave, and the foe's big move lands on the wrong target.", spot: 'hud:me' },
      { turn: 1, text: 'Mudslide is winding up Tremor, and Earth beats my Thunder. That would knock me out.', spot: 'intent' },
      { turn: 1, text: 'Hit & Run strikes first, then swaps me out. Pick Willow to come in: Wood shrugs off Earth.', spot: 'move:sig_ape', gate: { type: 'move', move: 'sig_ape' } },
      { turn: 2, text: 'Willow took the Tremor at x0.7, and Thunder feeds Wood, so she came in with +1 Energy. Verdant Slash!', spot: 'move:wood_tech', gate: { type: 'move', move: 'wood_tech' } },
    ],
    solution: [M(1, 1), M(1)],
    outro: 'Hit, run, and let the right teammate take the blow. Free damage, free Energy, no risk.',
  }),
  lesson('ape', 2, {
    seed: 3702, title: 'Tag Out', concept: 'Pick who takes the hit',
    blurb: 'Two teammates on the bench. Only one of them wants this hit.',
    mine: [
      { cls: 'ape', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech', 'sig_ape'], name: 'Kip' },
      { cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Granite' },
      { cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Rivet' },
    ],
    foes: [{ cls: 'tiger', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Thornfang', khi: 2 }],
    foe: { script: ['wood_tech', 'wood_strike', 'wood_strike', 'wood_tech', 'wood_strike', 'wood_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.8 }],
    coach: [
      { turn: 1, text: 'Wood beats my Thunder, and Granite\'s Earth too. Metal resists Wood. Choose who to run to before you tap.', spot: 'intent' },
    ],
    solution: [M(2, 2), G, M(1)],
    outro: 'The right teammate turned their best hit into a scratch. Every swap is a choice: make it on your terms.',
  }),
  lesson('ape', 3, {
    seed: 3703, title: 'Ape Trial', concept: 'Run at the right moment',
    blurb: 'Their hits switch between my weakness and Willow\'s. Time the run and the finish is free.',
    mine: [
      { cls: 'ape', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech', 'sig_ape'], name: 'Kip' },
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech', 'wood_ult'], name: 'Willow', khi: 2 },
    ],
    foes: [{ cls: 'buffalo', els: ['metal'], moves: ['metal_strike', 'earth_strike'], name: 'Ironclay', khi: 1, hp: 0.9 }],
    foe: { script: loop('earth_strike', 'metal_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.68 }],
    coach: [
      { turn: 1, text: 'Hint: Earth hits me hard and Metal hits Willow hard. Thunder feeds Wood, so Willow gains 1 Energy every time she comes in after me.', spot: 'bench:1' },
    ],
    solution: [G, M(1), M(2, 1), M(1)],
    outro: 'Block the hit you fear, trade on the one you do not, and run just before the next. You think like an Ape.',
  }),

  // ---------- Eagle: Talon Dive ----------
  lesson('eagle', 1, {
    seed: 3801, title: 'Meet the Eagle', concept: 'Talon Dive moves first',
    blurb: 'Aquila strikes before the foe can, even a faster one.',
    mine: [{ cls: 'eagle', els: ['wind'], moves: ['wind_strike', 'sig_eagle'], name: 'Aquila', hp: 0.3 }],
    foes: [
      { cls: 'rat', els: ['earth'], moves: ['earth_strike'], name: 'Burrow', hp: 0.3 },
      { cls: 'goat', els: ['earth'], moves: ['earth_strike'], name: 'Slate', hp: 0.2 },
    ],
    foe: { script: loop('earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: "I'm Aquila. Eagles are speedsters, but Burrow the Rat is even faster than me, and one more hit drops me.", spot: 'hud:foe' },
      { turn: 1, text: 'Talon Dive has priority: it goes before normal moves, whoever is faster. Dive!', spot: 'move:sig_eagle', gate: { type: 'move', move: 'sig_eagle' } },
      { turn: 2, text: 'Slate is slower than me, so a free Wind Blade lands first anyway. Save the dive for when speed is not enough.', spot: 'move:wind_strike', gate: { type: 'move', move: 'wind_strike' } },
    ],
    solution: [M(1), M(0)],
    outro: 'Speed decides who moves first, unless a move has priority. Then priority wins.',
  }),
  lesson('eagle', 2, {
    seed: 3802, title: 'First Blood', concept: 'Dive the faster foe, strike the slower',
    blurb: 'Two foes, one faster than me. Spend the dive where it counts.',
    mine: [{ cls: 'eagle', els: ['wind'], moves: ['wind_strike', 'wind_tech', 'sig_eagle'], name: 'Aquila', hp: 0.4 }],
    foes: [
      { cls: 'rat', els: ['crystal'], moves: ['crystal_strike', 'crystal_tech'], name: 'Prism Rat', hp: 0.3, khi: 2 },
      { cls: 'buffalo', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Kiln', hp: 0.5, khi: 2 },
    ],
    foe: { script: ['crystal_tech', 'fire_tech', 'fire_strike', 'fire_strike', 'fire_strike', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Prism Rat is faster than me, and its Crystal Edge would end me. Dive it. Then read what Kiln plans.', spot: 'hud:foe' },
    ],
    solution: [M(2), G, M(1)],
    outro: 'Dive when speed fails you, guard when it does not matter, and strike when the path is clear.',
  }),
  lesson('eagle', 3, {
    seed: 3803, title: 'Eagle Trial', concept: 'Win the race to the finish',
    blurb: 'Two Rats, both faster than me, and I fall to one hit. Make sure mine land first.',
    mine: [{ cls: 'eagle', els: ['wind'], moves: ['wind_strike', 'wind_tech', 'sig_eagle'], name: 'Aquila', hp: 0.3, khi: 0 }],
    foes: [
      { cls: 'rat', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech'], name: 'Zap', hp: 0.3, khi: 1 },
      { cls: 'rat', els: ['ice'], moves: ['ice_strike', 'ice_tech'], name: 'Rime', hp: 0.4, khi: 1 },
    ],
    foe: { script: ['thunder_strike', 'thunder_strike', 'ice_strike', 'ice_strike', 'ice_strike', 'ice_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: I start with no Energy, and Talon Dive costs 1. Guard earns 2.', spot: 'energy' },
    ],
    solution: [G, M(2), G, M(2)],
    outro: 'Every hit landed first. That is what it means to rule the sky.',
  }),

  // ---------- Toad: Devour ----------
  lesson('toad', 1, {
    seed: 3901, title: 'Meet the Toad', concept: 'Devour: swallow a super-effective hit',
    blurb: 'Uncle Coc eats the very hit he is weakest to.',
    mine: [{ cls: 'toad', els: ['water'], moves: ['water_strike', 'earth_strike', 'sig_toad'], name: 'Uncle Coc', hp: 0.6 }],
    foes: [{ cls: 'eagle', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech'], name: 'Sparkwing', khi: 2, hp: 0.35 }],
    foe: { script: ['thunder_tech', 'thunder_strike', 'thunder_strike', 'thunder_strike', 'thunder_strike', 'thunder_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.55 }],
    coach: [
      { turn: 1, text: "I'm Uncle Coc. Toads are absorbers: the hits that should hurt me most are the ones I eat.", spot: 'hud:me' },
      { turn: 1, text: 'Thunder beats Water, so Thunderclap would hit me at x1.5.', spot: 'intent' },
      { turn: 1, text: 'Devour: a super-effective hit heals me instead of hurting me. It does nothing against other hits. Open wide.', spot: 'move:sig_toad', gate: { type: 'move', move: 'sig_toad' } },
      { turn: 2, text: 'Delicious. My Water hits are resisted by Thunder, but Earth beats it. Rock Fist.', spot: 'move:earth_strike', gate: { type: 'move', move: 'earth_strike' } },
    ],
    solution: [M(2), M(1)],
    outro: 'Their best move became my lunch. Know your weakness and you can feed on it.',
  }),
  lesson('toad', 2, {
    seed: 3902, title: 'Only the Strong Ones', concept: 'Devour only super-effective hits',
    blurb: 'They mix their hits. Swallow the right ones.',
    mine: [{ cls: 'toad', els: ['water'], moves: ['water_strike', 'earth_strike', 'earth_tech', 'sig_toad'], name: 'Uncle Coc', hp: 0.6 }],
    foes: [{ cls: 'ape', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech', 'n_strike'], name: 'Voltape', khi: 2 }],
    foe: { script: ['thunder_tech', 'n_strike', 'thunder_strike', 'thunder_tech', 'n_strike', 'thunder_strike', 'thunder_strike', 'thunder_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'hp', min: 0.75 }],
    coach: [
      { turn: 1, text: 'Jab has no element, so Devour cannot eat it. Thunder hits I can. And Devour cannot be used twice in a row.', spot: 'intent' },
    ],
    solution: [M(3), M(1), M(3), G, M(2)],
    outro: 'Eat the Thunder, take the Jabs. A full toad is a patient toad.',
  }),
  lesson('toad', 3, {
    seed: 3903, title: 'Toad Trial', concept: 'Feast on the Ultimate',
    blurb: 'Their Ultimate is super-effective on me. I have been waiting for it.',
    mine: [{ cls: 'toad', els: ['water'], moves: ['water_strike', 'earth_strike', 'earth_tech', 'sig_toad'], name: 'Uncle Coc', hp: 0.2 }],
    foes: [{ cls: 'dragon', els: ['thunder'], moves: ['thunder_strike', 'thunder_tech', 'thunder_ult'], name: 'Stormking', khi: 2, hp: 0.9 }],
    foe: { script: ['thunder_strike', 'thunder_strike', 'thunder_ult', 'thunder_strike', 'thunder_strike', 'thunder_strike', 'thunder_strike', 'thunder_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: I cannot Devour twice in a row, and Devour costs 1. The biggest meal comes third.', spot: 'move:sig_toad' },
    ],
    solution: [M(3), M(1), M(3), M(1), M(1)],
    outro: 'You fed me their whole storm. The fuller the toad, the harder the fall.',
  }),

  // ---------- Deer: Spirit Bloom ----------
  lesson('deer', 1, {
    seed: 4001, title: 'Meet the Deer', concept: 'Spirit Bloom heals 40%',
    blurb: 'Willow heals a huge chunk and keeps going.',
    mine: [{ cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech', 'sig_deer'], name: 'Willow', hp: 0.35, khi: 2 }],
    foes: [{ cls: 'buffalo', els: ['earth'], moves: ['earth_strike'], name: 'Clayhorn', hp: 0.7 }],
    foe: { script: loop('earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.35 }],
    coach: [
      { turn: 1, text: "I'm Willow. Deer are healers: we last longer than anyone, and that wins long fights.", spot: 'hud:me' },
      { turn: 1, text: 'Spirit Bloom costs 2 and heals 40% of my max HP. That is more than a Strike takes. Bloom.', spot: 'move:sig_deer', gate: { type: 'move', move: 'sig_deer' } },
      { turn: 2, text: 'Back in the fight. Wood beats Earth: Thorn Whip builds Energy as it hits.', spot: 'move:wood_strike', gate: { type: 'move', move: 'wood_strike' } },
      { turn: 3, text: 'Guard its Strike and keep the HP I just healed. Then Verdant Slash finishes it.', spot: 'guard' },
    ],
    solution: [M(2), M(0), G, M(1)],
    outro: 'A heal bigger than their hit means every trade goes my way. That is how a Deer wins.',
  }),
  lesson('deer', 2, {
    seed: 4002, title: 'Bloom Through the Breaks', concept: 'When a Guard would break, Bloom',
    blurb: 'Its Breaks smash my Guard. Guard the Strikes, and Bloom through the Breaks.',
    mine: [{ cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech', 'sig_deer'], name: 'Willow', hp: 0.6, khi: 2 }],
    foes: [{ cls: 'tiger', els: ['fire'], moves: ['fire_strike', 'fire_break'], name: 'Cinderclaw', khi: 1, hp: 0.6 }],
    foe: { script: loop('fire_break', 'fire_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.4 }],
    coach: [
      { turn: 1, text: 'A Break smashes a Guard for double damage, so never Guard into Flame Breaker: Bloom through it when I am low, or hit back. Save my Guards for its Strikes.', spot: 'move:sig_deer' },
    ],
    solution: [M(2), G, M(0), M(1)],
    outro: 'Guard what a Guard can stop, heal through what it cannot. That is how a Deer outlasts.',
  }),
  lesson('deer', 3, {
    seed: 4003, title: 'Deer Trial', concept: 'Two blooms, perfectly timed',
    blurb: 'Bloom too early and it is wasted. Too late and I fall. I will need two.',
    mine: [{ cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech', 'sig_deer'], name: 'Willow', hp: 0.4, khi: 1 }],
    foes: [{ cls: 'dragon', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Pyre', khi: 2, hp: 0.7 }],
    foe: { script: loop('fire_tech', 'fire_strike', 'fire_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 6 }, { kind: 'hp', min: 0.3 }],
    coach: [
      { turn: 1, text: 'Hint: Fire beats Wood. Count how much each hit takes, and Bloom only when the next one would drop me.', spot: 'hud:me' },
    ],
    solution: [G, M(0), M(2), G, M(2), M(1)],
    outro: 'Not one heal wasted. A healer who times it right never needs a second chance.',
  }),

  // ---------- Beetle: Shellbreaker ----------
  lesson('beetle', 1, {
    seed: 4101, title: 'Meet the Beetle', concept: 'Shellbreaker smashes Guards and shields',
    blurb: 'Anvil breaks through a Guard, then through a stone shield.',
    mine: [{ cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'sig_beetle'], name: 'Anvil' }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_util'], name: 'Pebblewall', khi: 2 }],
    foe: { script: ['guard', 'earth_util', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: "I'm Anvil. Beetles are breakers: Guards and shields are just more things to crack.", spot: 'hud:me' },
      { turn: 1, text: 'Pebblewall will Guard. Shellbreaker is a Break: against a Guard it deals double and Stuns. Smash it.', spot: 'move:sig_beetle', gate: { type: 'move', move: 'sig_beetle' } },
      { turn: 2, text: 'Stunned, it cannot Guard this turn. It will raise Stone Skin instead, a shield that soaks up damage. Build Energy.', spot: 'move:metal_strike', gate: { type: 'move', move: 'metal_strike' } },
      { turn: 3, text: 'Most hits have to chew through that shield first. Shellbreaker goes straight past it.', spot: 'move:sig_beetle', gate: { type: 'move', move: 'sig_beetle' } },
    ],
    solution: [M(1), M(0), M(1)],
    outro: 'Guard or shield, it is all the same to a Beetle. Break first, ask questions later.',
  }),
  lesson('beetle', 2, {
    seed: 4102, title: 'Crack the Shell', concept: 'Break the Guard, pierce the shield',
    blurb: 'A turtle that guards and shields in turn. Every turn needs the right answer.',
    mine: [{ cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_beetle'], name: 'Anvil' }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_util'], name: 'Bunker', khi: 3 }],
    foe: { script: loop('earth_util', 'guard', 'earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.8 }],
    coach: [
      { turn: 1, text: 'Strikes bounce off a Guard and get soaked by Stone Skin. Shellbreaker beats both. Keep Energy for it.', spot: 'move:sig_beetle' },
    ],
    solution: [M(0), M(2), G, M(1)],
    outro: 'Read the shell, pick the hammer. Nothing stays closed against a Beetle.',
  }),
  lesson('beetle', 3, {
    seed: 4103, title: 'Beetle Trial', concept: 'Break at the right moment',
    blurb: 'One hit from falling, against a wall of stone. One smash, perfectly placed.',
    mine: [{ cls: 'beetle', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_beetle'], name: 'Anvil', hp: 0.2 }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'earth_util'], name: 'Rampart', khi: 2 }],
    foe: { script: ['earth_util', 'earth_strike', 'guard', 'earth_strike', 'guard', 'earth_strike', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: a Strike that lands first cuts a Break in half, so never Break into a Strike. Guards and shields are fair game.', spot: 'intent' },
    ],
    solution: [M(0), G, M(2), M(1)],
    outro: 'Every smash landed where it hurt most. You hit like a Beetle Master.',
  }),

  // ---------- Koi: Dragon Gate ----------
  lesson('koi', 1, {
    seed: 4201, title: 'Meet the Koi', concept: 'Dragon Gate: evolve for good',
    blurb: 'Ripple saves up 5 Energy and leaps the Dragon Gate.',
    mine: [{ cls: 'koi', els: ['water'], moves: ['water_strike', 'water_tech', 'sig_koi'], name: 'Ripple', khi: 3, hp: 0.6 }],
    foes: [{ cls: 'horse', els: ['fire'], moves: ['fire_strike'], name: 'Emberhoof', hp: 0.6 }],
    foe: { script: loop('fire_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: "I'm Ripple, a Koi. Koi are evolvers: slow to start, but once I leap the Dragon Gate I stay stronger.", spot: 'hud:me' },
      { turn: 1, text: 'Dragon Gate costs all 5 Energy. A Guard against a Strike pays 2. Guard first.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 2, text: 'Five Energy. Leap! Attack, Defense and Speed rise by 20% for the rest of the battle, and I heal 20%.', spot: 'move:sig_koi', gate: { type: 'move', move: 'sig_koi' } },
      { turn: 3, text: 'Evolved, and that lasts all battle. I am out of Energy, so Guard the next Strike to earn some back.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 4, text: 'Water beats Fire, and my evolved attack is 20% stronger. Riptide!', spot: 'move:water_tech', gate: { type: 'move', move: 'water_tech' } },
    ],
    solution: [G, M(2), G, M(1)],
    outro: 'Five Energy for a change that lasts the whole battle. The longer the fight, the better the leap.',
  }),
  lesson('koi', 2, {
    seed: 4202, title: 'Free Leap', concept: 'Leap while they hide: heal and harden',
    blurb: 'Hurt, with a full tank of Energy. Their Guard is my chance to change for good.',
    mine: [{ cls: 'koi', els: ['water'], moves: ['water_strike', 'water_tech', 'sig_koi'], name: 'Ripple', khi: 5, hp: 0.4 }],
    foes: [{ cls: 'turtle', els: ['wind'], moves: ['wind_strike', 'wind_break'], name: 'Galeshell', khi: 0, hp: 0.8 }],
    foe: { script: ['guard', ...loop('wind_strike', 'wind_break')], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Galeshell is guarding, so my hits would bounce. The Gate is not a hit: it heals me 20% and hardens me against those Breaks for the rest of the battle.', spot: 'intent' },
    ],
    solution: [M(2), M(0), M(0), M(1)],
    outro: 'Their safe turn became my evolution. Leap when nothing can punish it, and the rest of the fight is yours.',
  }),
  lesson('koi', 3, {
    seed: 4203, title: 'Koi Trial', concept: 'Leap, then outrun',
    blurb: 'Full of Energy, facing a faster foe whose Earth beats my Water. Leap now or never.',
    mine: [{ cls: 'koi', els: ['water'], moves: ['water_strike', 'water_tech', 'sig_koi'], name: 'Ripple', khi: 5, hp: 0.6 }],
    foes: [{ cls: 'fox', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Sandfox', khi: 1, hp: 0.5 }],
    foe: { script: ['earth_strike', 'earth_tech', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_tech', 'earth_strike', 'earth_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: Sandfox is faster than me, for now. Evolving raises my Speed by 20%.', spot: 'hud:foe' },
    ],
    solution: [M(2), G, M(0), M(1)],
    outro: 'The Gate turned the race around. Master the long game and the short one follows.',
  }),

  // ---------- Rat: Scurry ----------
  lesson('rat', 1, {
    seed: 4301, title: 'Meet the Rat', concept: 'Scurry: first, and +2 Energy',
    blurb: 'Ty nibbles first and pockets twice the Energy.',
    mine: [{ cls: 'rat', els: ['water'], moves: ['water_strike', 'water_ult', 'sig_rat'], name: 'Ty', khi: 2 }],
    foes: [{ cls: 'goat', els: ['metal'], moves: ['metal_strike'], name: 'Tin Ram', hp: 0.8 }],
    foe: { script: loop('metal_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Ty. Rats are scavengers: small bites, fast, and we always come away with more than we spent.", spot: 'hud:me' },
      { turn: 1, text: "Leviathan's Call costs 4 and I have 2. Scurry is free, moves first, and gives +2 Energy instead of +1. Bite.", spot: 'move:sig_rat', gate: { type: 'move', move: 'sig_rat' } },
      { turn: 2, text: "Four Energy, a turn earlier than any other Strike could get me there. Leviathan's Call!", spot: 'move:water_ult', gate: { type: 'move', move: 'water_ult' } },
    ],
    solution: [M(2), M(1)],
    outro: 'A free move that pays double. Rats never go hungry.',
  }),
  lesson('rat', 2, {
    seed: 4302, title: 'Fast Money', concept: 'Scurry to your Ultimate',
    blurb: 'The fastest road to an Ultimate is a Rat\'s road.',
    mine: [{ cls: 'rat', els: ['water'], moves: ['water_strike', 'water_tech', 'water_ult', 'sig_rat'], name: 'Ty' }],
    foes: [{ cls: 'turtle', els: ['metal'], moves: ['metal_strike', 'metal_break', 'metal_util'], name: 'Tinshell', khi: 5, hp: 0.9 }],
    foe: { script: loop('metal_break', 'metal_util', 'metal_break'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: "Leviathan's Call costs 4, and Guarding against a Break gets me Stunned. Count how fast each move gets me there.", spot: 'move:water_ult' },
    ],
    solution: [M(3), M(3), M(2)],
    outro: 'Two bites, one wave. Nobody reaches an Ultimate faster than a Rat.',
  }),
  lesson('rat', 3, {
    seed: 4303, title: 'Rat Trial', concept: 'First bite, last bite',
    blurb: 'Two foes with priority moves, and one hit drops me. Who moves first?',
    mine: [{ cls: 'rat', els: ['water'], moves: ['water_strike', 'water_tech', 'sig_rat'], name: 'Ty', hp: 0.2, khi: 0 }],
    foes: [
      { cls: 'eagle', els: ['metal'], moves: ['metal_strike', 'sig_eagle'], name: 'Steeltalon', hp: 0.4, khi: 2 },
      { cls: 'horse', els: ['metal'], moves: ['metal_strike', 'sig_horse'], name: 'Ironmane', hp: 0.2, khi: 2 },
    ],
    foe: { script: ['sig_eagle', 'metal_strike', 'sig_horse', 'sig_horse', 'metal_strike', 'metal_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: one hit drops me, and both of them have priority moves. Scurry has priority too, and I am the fastest Xomu there is.', spot: 'move:sig_rat' },
    ],
    solution: [G, M(1), M(2)],
    outro: 'First in, first out, and full pockets. You scavenge like a Rat Master.',
  }),

  // ---------- Buffalo: Stampede ----------
  lesson('buffalo', 1, {
    seed: 4401, title: 'Meet the Buffalo', concept: 'Stampede: break and toughen',
    blurb: 'Old Suu breaks the Guard and digs in.',
    mine: [{ cls: 'buffalo', els: ['earth'], moves: ['earth_strike', 'sig_buffalo'], name: 'Old Suu' }],
    foes: [{ cls: 'tiger', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Razor', khi: 2 }],
    foe: { script: ['guard', 'metal_strike', 'metal_strike', 'metal_strike', 'metal_strike', 'metal_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.7 }],
    coach: [
      { turn: 1, text: "I'm Old Suu. Buffalo are bruisers: slow, but every charge leaves me harder to hurt.", spot: 'hud:me' },
      { turn: 1, text: 'Razor will Guard. Stampede is a Break: double damage through the Guard, a Stun, and my Defense rises 20% for three turns.', spot: 'move:sig_buffalo', gate: { type: 'move', move: 'sig_buffalo' } },
      { turn: 2, text: 'A broken Guard also costs Razor 1 Energy, and my Defense is up. Its hit will land soft. Finish it.', spot: 'move:earth_strike', gate: { type: 'move', move: 'earth_strike' } },
    ],
    solution: [M(1), M(0)],
    outro: 'Break their wall and build my own. The longer we trade, the better it gets for me.',
  }),
  lesson('buffalo', 2, {
    seed: 4402, title: 'Dig In', concept: 'Stampede before the storm',
    blurb: 'Slow as I am, they will hit first. Make those hits small.',
    mine: [{ cls: 'buffalo', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_buffalo'], name: 'Old Suu' }],
    foes: [{ cls: 'dog', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Thornhound', khi: 2 }],
    foe: { script: ['guard', 'wood_strike', 'wood_strike', 'guard', 'wood_tech', 'wood_strike', 'guard', 'wood_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: 'Wood beats Earth, and Thornhound is faster than me. A Stampede into its Guard stuns it and toughens me for what comes next.', spot: 'move:sig_buffalo' },
    ],
    solution: [M(2), G, M(1)],
    outro: 'They hit first and it barely mattered. A Buffalo wins the long trade.',
  }),
  lesson('buffalo', 3, {
    seed: 4403, title: 'Buffalo Trial', concept: 'Two charges, no mercy',
    blurb: 'A turtle that guards whenever it can. Make every Guard a mistake.',
    mine: [{ cls: 'buffalo', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_buffalo'], name: 'Old Suu', hp: 0.3 }],
    foes: [{ cls: 'turtle', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Ironback', khi: 2 }],
    foe: { script: ['guard', 'metal_strike', 'guard', 'metal_strike', 'guard', 'metal_tech', 'guard', 'metal_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: Stampede costs 1, and a Stunned foe cannot Guard on the turn after.', spot: 'move:sig_buffalo' },
    ],
    solution: [M(2), M(0), M(2)],
    outro: 'Every Guard they raised, you broke. That is how a Buffalo clears a field.',
  }),

  // ---------- Cat: Nine Lives ----------
  lesson('cat', 1, {
    seed: 4501, title: 'Meet the Cat', concept: 'Nine Lives: cleanse and shield',
    blurb: 'Mao shakes off poison and shields up in one move.',
    mine: [{ cls: 'cat', els: ['dark'], moves: ['dark_strike', 'dark_tech', 'sig_cat'], name: 'Mao', khi: 1 }],
    foes: [{ cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'sig_serpent'], name: 'Fangle', hp: 0.5, khi: 1 }],
    foe: { script: ['sig_serpent', 'poison_strike', 'poison_strike', 'poison_strike', 'poison_strike', 'poison_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Mao. Cats are survivors: poison, burns, big hits, I walk away from all of them.", spot: 'hud:me' },
      { turn: 1, text: 'Fangle is about to bite with Venom Fang. Guard it and bank 2 Energy.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 2, text: 'The Guard stopped the bite, but not the venom: 10% of my HP every turn. Nine Lives cures it and adds a shield worth 30% of my HP.', spot: 'move:sig_cat', gate: { type: 'move', move: 'sig_cat' } },
      { turn: 3, text: 'Cured, with a shield up to soak the next hit. Umbral Slash!', spot: 'move:dark_tech', gate: { type: 'move', move: 'dark_tech' } },
    ],
    solution: [G, M(2), M(1)],
    outro: 'Cured, shielded and still swinging. Nine lives is not a figure of speech.',
  }),
  lesson('cat', 2, {
    seed: 4502, title: 'Shake It Off', concept: 'Cleanse at the right time',
    blurb: 'They burn me and keep swinging. One move answers both.',
    mine: [{ cls: 'cat', els: ['dark'], moves: ['dark_strike', 'dark_tech', 'sig_cat'], name: 'Mao' }],
    foes: [{ cls: 'dragon', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_util'], name: 'Scorch', khi: 2 }],
    foe: { script: ['fire_util', 'fire_strike', 'fire_strike', 'fire_util', 'fire_tech', 'fire_strike', 'fire_strike', 'fire_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'A burn weakens my attacks and chips my HP. Nine Lives clears it and blocks the next big hit with a shield.', spot: 'move:sig_cat' },
    ],
    solution: [M(0), M(2), M(0), M(1)],
    outro: 'Burn, cure, shield, strike. Survivors do not avoid trouble, they outlast it.',
  }),
  lesson('cat', 3, {
    seed: 4503, title: 'Cat Trial', concept: 'Survive the impossible turn',
    blurb: 'Venom, a heavy lash, then more. Half my HP to get through it all.',
    mine: [{ cls: 'cat', els: ['dark'], moves: ['dark_strike', 'dark_tech', 'sig_cat'], name: 'Mao', hp: 0.5, khi: 1 }],
    foes: [{ cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'poison_tech', 'sig_serpent'], name: 'Vipress', khi: 2, hp: 0.6 }],
    foe: { script: ['sig_serpent', 'poison_strike', 'poison_strike', 'sig_serpent', 'poison_tech', 'poison_strike', 'poison_strike', 'poison_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: I cannot Guard two turns running, but my shield can soak a hit too. And the sooner poison is cured, the less it takes.', spot: 'move:sig_cat' },
    ],
    solution: [M(0), M(2), G, M(1)],
    outro: 'Every life spent wisely. You land on your feet like a Cat Master.',
  }),

  // ---------- Horse: Gallop ----------
  lesson('horse', 1, {
    seed: 4601, title: 'Meet the Horse', concept: 'Gallop: first now, faster after',
    blurb: 'Gale charges ahead, and stays ahead.',
    mine: [{ cls: 'horse', els: ['fire'], moves: ['fire_strike', 'sig_horse'], name: 'Gale', hp: 0.5, khi: 2 }],
    foes: [{ cls: 'fox', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Quicksilver', hp: 0.6, khi: 2 }],
    foe: { script: loop('metal_strike', 'metal_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.25 }],
    coach: [
      { turn: 1, text: "I'm Gale. Horses are chargers: we hit first and keep the lead. Quicksilver is a Fox, though, and faster than me.", spot: 'hud:foe' },
      { turn: 1, text: 'Gallop has priority, so it lands first anyway, and it raises my Speed by 20% for three turns. Charge!', spot: 'move:sig_horse', gate: { type: 'move', move: 'sig_horse' } },
      { turn: 2, text: 'Now I am faster than Quicksilver, so even a plain Ember Shot goes first. Fire beats Metal: finish it.', spot: 'move:fire_strike', gate: { type: 'move', move: 'fire_strike' } },
    ],
    solution: [M(1), M(0)],
    outro: 'One charge and the race is mine for three turns. Speed you keep is worth more than speed you borrow.',
  }),
  lesson('horse', 2, {
    seed: 4602, title: 'Take the Lead', concept: 'Gallop, then cash in',
    blurb: 'A faster foe winding up big hits. Get ahead and stay there.',
    mine: [{ cls: 'horse', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_horse'], name: 'Gale', hp: 0.8 }],
    foes: [{ cls: 'eagle', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Dustwing', khi: 1 }],
    foe: { script: loop('earth_strike', 'earth_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.4 }],
    coach: [
      { turn: 1, text: 'Dustwing outspeeds me. With Gallop\'s speed I move first for three turns, and first is what matters when both of us are low.', spot: 'move:sig_horse' },
    ],
    solution: [M(2), G, M(1)],
    outro: 'You took the lead on turn one and never gave it back. That is a Charger.',
  }),
  lesson('horse', 3, {
    seed: 4603, title: 'Horse Trial', concept: 'Time the charge',
    blurb: 'A faster foe, three turns and just enough Energy. The order is everything.',
    mine: [{ cls: 'horse', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_horse'], name: 'Gale', hp: 0.5, khi: 2 }],
    foes: [{ cls: 'rat', els: ['wind'], moves: ['wind_strike', 'wind_tech'], name: 'Zephyr', khi: 1, hp: 0.8 }],
    foe: { script: loop('wind_strike', 'wind_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: Zephyr is a Rat, faster than anything, and Wind beats Fire. Gallop costs 1 and has priority. Spend your Energy in the right order.', spot: 'hud:foe' },
    ],
    solution: [M(1), G, M(2)],
    outro: 'You charged at the exact moment the race turned. Every Horse dreams of a run like that.',
  }),

  // ---------- Goat: Mountain Ram ----------
  lesson('goat', 1, {
    seed: 4701, title: 'Meet the Goat', concept: 'Mountain Ram drags the weak one in',
    blurb: 'Granite rams the wall aside and pulls out the one hiding behind it.',
    mine: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_goat'], name: 'Granite', khi: 2 }],
    foes: [
      { cls: 'turtle', els: ['metal'], moves: ['metal_strike'], name: 'Bulwark', hp: 0.5 },
      { cls: 'eagle', els: ['thunder'], moves: ['thunder_strike'], name: 'Fizz', hp: 0.3 },
    ],
    foe: { script: ['guard', 'thunder_strike', 'guard', 'metal_strike', 'guard', 'metal_strike', 'guard', 'metal_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Granite. Goats are wardens: I decide who stands in front of me.", spot: 'hud:me' },
      { turn: 1, text: 'Bulwark is a wall, and Fizz is hurt on their bench. Mountain Ram is a Break that shoves the foe out and drags in the most hurt of their bench.', spot: 'team:foe' },
      { turn: 1, text: 'Bulwark is guarding, so the Ram breaks through for double too. Ram!', spot: 'move:sig_goat', gate: { type: 'move', move: 'sig_goat' } },
      { turn: 2, text: 'Fizz is out in front now, hurt, and Earth beats Thunder. Finish it.', spot: 'move:earth_strike', gate: { type: 'move', move: 'earth_strike' } },
      { turn: 3, text: 'Bulwark had to come back, and it is guarding again. You know what to do.', spot: 'move:sig_goat', gate: { type: 'move', move: 'sig_goat' } },
    ],
    solution: [M(2), M(0), M(2)],
    outro: 'They chose their wall. I chose their weak link. The Warden picks the fight.',
  }),
  lesson('goat', 2, {
    seed: 4702, title: 'Pull Them Out', concept: 'Ram away the threat',
    blurb: 'Their Fire Xomu would roast my partner. Drag it out and deal with it first.',
    mine: [
      { cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_goat'], name: 'Granite', khi: 2 },
      { cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Rivet', khi: 2 },
    ],
    foes: [
      { cls: 'deer', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Mossback', khi: 2, hp: 0.8 },
      { cls: 'rooster', els: ['fire'], moves: ['fire_strike', 'fire_tech'], name: 'Cinder', hp: 0.3, khi: 1 },
    ],
    foe: { script: ['wood_tech', 'wood_strike', 'fire_tech', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'hp', min: 0.4 }],
    coach: [
      { turn: 1, text: 'Wood beats my Earth, but Rivet\'s Metal beats Wood. Cinder\'s Fire beats Metal, though. Guard the opening hit, Ram Cinder out and deal with it, then let Rivet loose.', spot: 'move:sig_goat' },
    ],
    solution: [G, M(2), M(1), SW(1), M(1)],
    outro: 'Pick the matchup, win the matchup. A Warden never fights on the foe\'s terms.',
  }),
  lesson('goat', 3, {
    seed: 4703, title: 'Goat Trial', concept: 'Ram, rinse, repeat',
    blurb: 'Three foes behind a guard-happy wall that beats me. Drag them out in the order you want.',
    mine: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'sig_goat'], name: 'Granite', hp: 0.5 }],
    foes: [
      { cls: 'turtle', els: ['wood'], moves: ['wood_strike'], name: 'Barkshell', hp: 0.7 },
      { cls: 'crane', els: ['fire'], moves: ['fire_strike'], name: 'Flicker', hp: 0.2 },
      { cls: 'fox', els: ['thunder'], moves: ['thunder_strike'], name: 'Static', hp: 0.5 },
    ],
    foe: { script: ['guard', 'fire_strike', 'guard', 'thunder_strike', 'guard', 'wood_strike', 'guard', 'wood_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: the Ram drags in their most hurt benched Xomu, and into a Guard it hits twice as hard. Barkshell\'s Wood beats my Earth.', spot: 'team:foe' },
    ],
    solution: [M(2), M(0), M(2), M(0), M(2)],
    outro: 'They never got to fight the fight they wanted. You warden like a Goat Master.',
  }),

  // ---------- Rooster: Dawn Crow ----------
  lesson('rooster', 1, {
    seed: 4801, title: 'Meet the Rooster', concept: 'Dawn Crow: free Energy and speed',
    blurb: 'Flare crows, and the whole fight speeds up.',
    mine: [{ cls: 'rooster', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_rooster'], name: 'Flare', hp: 0.5 }],
    foes: [{ cls: 'fox', els: ['metal'], moves: ['metal_strike', 'metal_tech'], name: 'Tinfox', hp: 0.6, khi: 1 }],
    foe: { script: loop('metal_strike', 'metal_tech'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 2 }, { kind: 'hp', min: 0.2 }],
    coach: [
      { turn: 1, text: "I'm Flare. Roosters are heralds: I crow, and everything after happens on my time.", spot: 'hud:me' },
      { turn: 1, text: 'Dawn Crow costs nothing, gives +1 Energy and raises my Speed by 25% for three turns. Crow!', spot: 'move:sig_rooster', gate: { type: 'move', move: 'sig_rooster' } },
      { turn: 2, text: 'Two Energy, and now I outpace Tinfox. Fire beats Metal: Blazing Slash goes first.', spot: 'move:fire_tech', gate: { type: 'move', move: 'fire_tech' } },
    ],
    solution: [M(2), M(1)],
    outro: 'A free move that buys Energy and speed. Every fight is better after the Rooster crows.',
  }),
  lesson('rooster', 2, {
    seed: 4802, title: 'Wake Up Call', concept: 'Crow while it is safe',
    blurb: 'They guard first. That is my cue to crow.',
    mine: [{ cls: 'rooster', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_rooster'], name: 'Flare', hp: 0.6 }],
    foes: [{ cls: 'fox', els: ['wind'], moves: ['wind_strike', 'wind_tech'], name: 'Breeze', khi: 1, hp: 0.4 }],
    foe: { script: ['guard', 'wind_strike', 'wind_strike', 'guard', 'wind_tech', 'wind_strike', 'guard', 'wind_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'Wind beats Fire, and Breeze is faster. A Guard turn is a free turn: crow on it and win the race after.', spot: 'move:sig_rooster' },
    ],
    solution: [M(2), M(1)],
    outro: 'Their Guard bought me a sunrise. Use the quiet turns and the loud ones go your way.',
  }),
  lesson('rooster', 3, {
    seed: 4803, title: 'Rooster Trial', concept: 'Every turn counts',
    blurb: 'No Energy, a faster foe at full HP, three turns. Waste nothing.',
    mine: [{ cls: 'rooster', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'fire_ult', 'sig_rooster'], name: 'Flare', hp: 0.5, khi: 0 }],
    foes: [{ cls: 'eagle', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Dustcrest', khi: 1 }],
    foe: { script: loop('earth_strike', 'guard', 'earth_tech', 'earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: Phoenix Nova is out of reach today. Dustcrest is faster than me until I crow, and a crow is free.', spot: 'move:sig_rooster' },
    ],
    solution: [M(0), M(3), M(1)],
    outro: 'Not one turn wasted, and the last one landed first. You herald like a Rooster Master.',
  }),

  // ---------- Dog: Watchdog ----------
  lesson('dog', 1, {
    seed: 4901, title: 'Meet the Dog', concept: 'Watchdog: Defense up, team healed',
    blurb: 'Rivet digs in and patches up the whole pack.',
    mine: [
      { cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_dog'], name: 'Rivet', hp: 0.7 },
      { cls: 'crane', els: ['wind'], moves: ['wind_strike'], name: 'Hac', hp: 0.5 },
    ],
    foes: [{ cls: 'boar', els: ['wood'], moves: ['wood_strike', 'wood_tech'], name: 'Bramblehog', khi: 2, hp: 0.7 }],
    foe: { script: ['wood_tech', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike', 'wood_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Rivet. Dogs are guardians: I hold the line, and I look after the pack behind me.", spot: 'hud:me' },
      { turn: 1, text: 'Bramblehog opens with its big Verdant Slash. Guard it and bank 2 Energy.', spot: 'guard', gate: { type: 'guard' } },
      { turn: 2, text: 'Watchdog raises my Defense by 25% for three turns and heals every teammate by 10%, Hac on the bench too. Dig in.', spot: 'move:sig_dog', gate: { type: 'move', move: 'sig_dog' } },
      { turn: 3, text: 'Metal beats Wood. Iron Cleave!', spot: 'move:metal_tech', gate: { type: 'move', move: 'metal_tech' } },
    ],
    solution: [G, M(2), M(1)],
    outro: 'Tougher me, healthier pack. A Guardian makes the whole team harder to beat.',
  }),
  lesson('dog', 2, {
    seed: 4902, title: 'Hold the Line', concept: 'Watchdog before the storm',
    blurb: 'Heavy hits incoming. Dig in first, then win the trade.',
    mine: [
      { cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_dog'], name: 'Rivet' },
      { cls: 'goat', els: ['earth'], moves: ['earth_strike'], name: 'Pebble', hp: 0.4 },
      { cls: 'crane', els: ['wind'], moves: ['wind_strike'], name: 'Hac', hp: 0.6 },
    ],
    foes: [{ cls: 'tiger', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Rockfang', khi: 2, hp: 0.6 }],
    foe: { script: loop('earth_tech', 'earth_strike', 'earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'Rockfang hits hard. Watchdog makes its hits smaller for three turns and patches up Pebble and Hac on the bench, and the last star counts all of us.', spot: 'move:sig_dog' },
    ],
    solution: [G, M(2), G, M(1)],
    outro: 'You held the line and the pack came through. Good dog.',
  }),
  lesson('dog', 3, {
    seed: 4903, title: 'Dog Trial', concept: 'Dig in and win the trade',
    blurb: 'No pack behind me this time, and a ram that hits as hard as I do. Dug in, I hit harder for longer.',
    mine: [{ cls: 'dog', els: ['metal'], moves: ['metal_strike', 'metal_tech', 'sig_dog'], name: 'Rivet', hp: 0.9, khi: 1 }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_tech'], name: 'Stoneram', khi: 2, hp: 0.7 }],
    foe: { script: loop('earth_strike', 'earth_tech', 'earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'Hint: Tremor comes every third turn, and nobody Guards twice in a row. Watchdog makes its hits smaller for three turns.', spot: 'intent' },
    ],
    solution: [M(2), G, M(1), G, M(1)],
    outro: 'Dug in, you traded blow for blow and came out ahead. That is a Dog Master.',
  }),

  // ---------- Boar: Tusk Charge ----------
  lesson('boar', 1, {
    seed: 5001, title: 'Meet the Boar', concept: 'Tusk Charge goes through shields',
    blurb: 'Bristle charges straight through a stone shield.',
    mine: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_boar'], name: 'Bristle', khi: 1 }],
    foes: [{ cls: 'goat', els: ['earth'], moves: ['earth_strike', 'earth_util'], name: 'Stoneskin', khi: 2, hp: 0.6 }],
    foe: { script: ['earth_util', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.45 }],
    coach: [
      { turn: 1, text: "I'm Bristle. Boars are berserkers: we hit harder than anyone and we do not stop for walls.", spot: 'hud:me' },
      { turn: 1, text: 'Stoneskin is raising a shield that soaks a quarter of its HP in damage. Let it. Build Energy with Ember Shot.', spot: 'move:fire_strike', gate: { type: 'move', move: 'fire_strike' } },
      { turn: 2, text: 'Most hits would chew through that shield first. Tusk Charge goes straight through it. Charge!', spot: 'move:sig_boar', gate: { type: 'move', move: 'sig_boar' } },
    ],
    solution: [M(0), M(2), M(0)],
    outro: 'A shield is a suggestion. A Boar does not take suggestions.',
  }),
  lesson('boar', 2, {
    seed: 5002, title: 'No Walls', concept: 'Save the charge for the shield',
    blurb: 'It keeps raising Stone Skin. Pick the hits that waste on it, and the one that does not.',
    mine: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_boar'], name: 'Bristle', khi: 2 }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike', 'earth_util'], name: 'Shalecoat', khi: 3 }],
    foe: { script: loop('earth_util', 'earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: 'A Stone Skin shield stays up until something chews through it. My Fire hits are stronger, but Tusk Charge ignores the shield. Watch the shield on its HP bar.', spot: 'hud:foe' },
    ],
    solution: [M(0), M(1), M(0), M(2)],
    outro: 'Fire when the way is clear, tusks when it is not. You charged at the right time.',
  }),
  lesson('boar', 3, {
    seed: 5003, title: 'Boar Trial', concept: 'Through the Nine Lives',
    blurb: 'A Cat that shields itself every chance it gets. Charge through every one.',
    mine: [{ cls: 'boar', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_boar'], name: 'Bristle', hp: 0.4, khi: 1 }],
    foes: [{ cls: 'cat', els: ['dark'], moves: ['dark_strike', 'dark_tech', 'sig_cat'], name: 'Shade', khi: 2 }],
    foe: { script: ['sig_cat', 'dark_strike', 'sig_cat', 'dark_strike', 'sig_cat', 'dark_strike', 'sig_cat', 'dark_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: Nine Lives gives Shade a shield worth 30% of its HP. Tusk Charge ignores it; nothing else I have does.', spot: 'move:sig_boar' },
    ],
    solution: [M(0), G, M(2), M(2)],
    outro: 'Nine lives, and you charged through every one. Bow to the Boar Master.',
  }),

  // ---------- Fox: Mirage ----------
  lesson('fox', 1, {
    seed: 3501, title: 'Meet the Fox', concept: 'Mirage: Strikes bounce back',
    blurb: 'Ho Ly reads a big hit coming and sends it back.',
    mine: [{ cls: 'fox', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_fox'], name: 'Ho Ly', khi: 1 }],
    foes: [{ cls: 'turtle', els: ['water'], moves: ['water_strike', 'water_ult'], name: 'Tidewall', khi: 4 }],
    foe: { script: ['water_ult', 'water_strike', 'water_strike', 'water_strike', 'water_strike', 'water_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.5 }],
    coach: [
      { turn: 1, text: "I'm Ho Ly. Foxes are tricksters: we win by making the foe's best move their worst.", spot: 'hud:me' },
      { turn: 1, text: "They are about to fire an Ultimate. Water beats Fire, so it would knock me out.", spot: 'intent' },
      { turn: 1, text: 'Mirage: if they Strike or use an Ultimate into it, I take nothing and they take 80% of their own blow. Cast it.', spot: 'move:sig_fox', gate: { type: 'move', move: 'sig_fox' } },
      { turn: 2, text: 'Their own wave nearly flattened them. Mirage cannot be cast twice in a row, so now we attack.', spot: 'hud:foe' },
    ],
    solution: [M(2), M(0), M(0)],
    outro: 'The bigger the blow, the better the Mirage. Wait for the swing, then step aside.',
  }),
  lesson('fox', 2, {
    seed: 3502, title: 'Read the Swing', concept: 'Mirage Strikes, not Breaks',
    blurb: 'A Break into Mirage hits even harder. Only answer Strikes with it.',
    mine: [{ cls: 'fox', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_fox'], name: 'Ho Ly' }],
    foes: [{ cls: 'beetle', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'earth_break'], name: 'Ironjaw', khi: 3 }],
    foe: { script: ['earth_tech', 'earth_break', 'earth_strike', 'earth_strike', 'earth_tech', 'earth_break', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: 'Mirage turns Strikes back but a Break into it deals x1.3. Read each intent before you cast.', spot: 'intent' },
    ],
    solution: [M(2), M(0), M(2), M(0)],
    outro: 'Mirage the Strikes, hit the Breaks. A trick only works on the right move.',
  }),
  lesson('fox', 3, {
    seed: 3503, title: 'Fox Trial', concept: 'Bait the big one',
    blurb: 'Three hits are coming, the last an Ultimate. Survive them all and let it end them.',
    mine: [{ cls: 'fox', els: ['fire'], moves: ['fire_strike', 'fire_tech', 'sig_fox'], name: 'Ho Ly', hp: 0.3 }],
    foes: [{ cls: 'dragon', els: ['earth'], moves: ['earth_strike', 'earth_tech', 'earth_ult'], name: 'Stonelord', khi: 2, hp: 0.7 }],
    foe: { script: ['earth_strike', 'earth_strike', 'earth_ult', 'earth_strike', 'earth_tech', 'earth_strike', 'earth_strike', 'earth_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: one more hit and I am out. Mirage costs 1 and cannot be cast twice in a row. Plan all three turns before the first.', spot: 'move:sig_fox' },
    ],
    solution: [M(2), G, M(2)],
    outro: 'You held the trick for the perfect moment. Every fox is proud of a read like that.',
  }),

  // ---------- Serpent: Venom Fang ----------
  lesson('serpent', 1, {
    seed: 3601, title: 'Meet the Serpent', concept: 'Venom Fang: poison that keeps working',
    blurb: 'Naga bites once, then lets the venom do the rest.',
    mine: [{ cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'sig_serpent'], name: 'Naga' }],
    foes: [{ cls: 'turtle', els: ['earth'], moves: ['earth_strike'], name: 'Bulwark', hp: 0.45 }],
    foe: { script: loop('earth_strike'), telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 3 }, { kind: 'hp', min: 0.6 }],
    coach: [
      { turn: 1, text: "I'm Naga. Serpents are afflictors: we hurt foes while they stand still.", spot: 'hud:me' },
      { turn: 1, text: 'Venom Fang bites and poisons. Poison takes 10% of max HP at the end of every turn, for three turns. Bite.', spot: 'move:sig_serpent', gate: { type: 'move', move: 'sig_serpent' } },
      { turn: 2, text: 'See the poison tag on Bulwark? It ticks no matter how thick its shell is. Hits plus venom.', spot: 'hud:foe' },
      { turn: 2, text: 'A Strike is coming. Guard it: the venom keeps working while I block.', spot: 'guard', gate: { type: 'guard' } },
    ],
    solution: [M(1), G, M(0)],
    outro: 'Venom counts max HP, so the tougher they are, the more it takes. Bite, then be patient.',
  }),
  lesson('serpent', 2, {
    seed: 3602, title: 'Patience', concept: 'Guard while the venom works',
    blurb: 'A huge wall of HP. Venom does not care.',
    mine: [{ cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'poison_tech', 'sig_serpent'], name: 'Naga' }],
    foes: [{ cls: 'turtle', els: ['water'], moves: ['water_strike', 'water_tech'], name: 'Deep Shell', khi: 2, hp: 0.6 }],
    foe: { script: ['water_tech', 'water_strike', 'water_strike', 'water_tech', 'water_strike', 'water_strike', 'water_tech', 'water_strike'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 4 }, { kind: 'hp', min: 0.3 }],
    coach: [
      { turn: 1, text: 'Deep Shell is Water: it resists my Poison hits and its waves hit me hard. Venom Fang is neutral, and its poison ignores Defense.', spot: 'move:sig_serpent' },
    ],
    solution: [M(2), G, M(1)],
    outro: 'They had the armour. I had the time. Venom always wins a long fight.',
  }),
  lesson('serpent', 3, {
    seed: 3603, title: 'Serpent Trial', concept: 'Let the venom finish it',
    blurb: 'A crystal wall that shrugs off my Poison hits. I only have to outlast it.',
    mine: [{ cls: 'serpent', els: ['poison'], moves: ['poison_strike', 'poison_tech', 'sig_serpent'], name: 'Naga', hp: 0.8 }],
    foes: [{ cls: 'turtle', els: ['crystal'], moves: ['crystal_strike', 'crystal_tech'], name: 'Geode', khi: 1 }],
    foe: { script: ['crystal_strike', 'crystal_tech', 'crystal_strike', 'crystal_strike', 'crystal_strike', 'crystal_tech', 'crystal_strike', 'crystal_tech'], telegraph: true },
    goals: [{ kind: 'win' }, { kind: 'turns', max: 5 }, { kind: 'faints', max: 0 }],
    coach: [
      { turn: 1, text: 'Hint: poison takes the same share of HP from a wall as from anyone. Bite, then keep me alive while it ticks.', spot: 'move:sig_serpent' },
    ],
    solution: [M(2), G, M(1), G, M(1)],
    outro: 'They had the armour. I had the time. You have the patience of a serpent.',
  }),
];
