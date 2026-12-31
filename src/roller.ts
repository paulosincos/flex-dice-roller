/**
 * The roller: the field with its check, the saved formulas and the buttons that build a formula. The panel of the
 * history and the dialog have the same one, and each says what a roll does there.
 */
import { Menu, Platform, setIcon } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { addNumber, dropCoins, editFormula, hasCoin, joinFront, markFor, onlyCoins, putCoin } from './build.ts';
import { coinWords, nextCoin } from './coin.ts';
import type { Faces } from './coin.ts';
import { explode, explosionOf } from './explode.ts';
import type { Explosion } from './explode.ts';
import { FormulaModal } from './formulas.ts';
import { t } from './i18n.ts';
import { formulaProblem, splitFormula } from './notation.ts';
import type { NotationName } from './notation.ts';
import { onLongPress } from './press.ts';
import { kindStyle } from './dice/rules.ts';
import type { Kind } from './dice/rules.ts';
import { isCount } from './symbols.ts';
import { ANY, GAME_IDS, makeTemplate, needsTrait, playedWith, templateOf, wildTest } from './templates.ts';
import type { Definition, Press, ReadyId, Template, Words } from './templates.ts';

/** The icon of a die that explodes. */
const EXPLOSION = 'flame';
/** What the button says of the last die, beside its icon. */
const EXPLOSION_SIGNS: Readonly<Record<Explosion, string>> = { off: '', once: '1×', endless: '∞' };

/** The shape of the solid of each die of symbols. */
const SHAPES: Readonly<Record<Kind, string>> = (() => {
  const [square, diamond, pentagon] = ['M3 3h10v10H3z', 'M8 1l6 7-6 7-6-7z', 'M8 1l7 5.2-2.7 8.3H3.7L1 6.2z'];
  return { boost: square, setback: square, ability: diamond, difficulty: diamond, proficiency: pentagon, challenge: pentagon, force: pentagon };
})();

export const kindName = (kind: Kind): string => t(`die.${kind}`);

function drawKind(parent: HTMLElement, kind: Kind): void {
  const shape = parent.createSvg('svg', { cls: 'flex-dice-roller-roller__kind', attr: { viewBox: '0 0 16 16', 'aria-hidden': 'true' } }).createSvg('path', { attr: { d: SHAPES[kind] } });
  shape.style.setProperty('fill', kindStyle(kind));
}

export const templateWords = (): Words => ({ hope: t('dialog.hope'), fear: t('dialog.fear') });

/** What the button of an upgrade does, in words. */
const upgradeText = (from: Kind, to: Kind): string => t('dialog.upgrade', { from: kindName(from), to: kindName(to) });

/** What the list of the ready buttons calls each one. */
export function readyName(id: ReadyId): string {
  switch (id) {
    case 'explosion':
      return t('dialog.explode');
    case 'advantage':
    case 'disadvantage':
      return `${t(`dialog.${id}`)} (d20)`;
    case 'advantage2d6':
      return `${t('dialog.advantage')} (2d6)`;
    case 'disadvantage2d6':
      return `${t('dialog.disadvantage')} (2d6)`;
    case 'advantageDuality':
      return `${t('dialog.advantage')} (Daggerheart)`;
    case 'disadvantageDuality':
      return `${t('dialog.disadvantage')} (Daggerheart)`;
    case 'hungerDifficulty':
      return `${t('dialog.hungerDifficulty')} (Vampire)`;
    case 'upgradeAbility':
      return upgradeText('ability', 'proficiency');
    case 'upgradeDifficulty':
      return upgradeText('difficulty', 'challenge');
    default:
      return t(`dialog.${id}`);
  }
}

/** What an empty field shows. It is a formula, and not a text to translate. */
const EXAMPLE = '2d6+3';

export interface RollerOptions {
  formula: string;
  /** Rolls what is in the field, which has no error that can be seen before rolling. `screen`: the players see it too. */
  roll: (formula: string, screen: boolean) => void;
  /** The formula was changed: a result that shows is not of it any more. */
  changed?: () => void;
  /** Without the saved formulas and the star: the formula is of a roll in a note. `screen`: the players can see it too. */
  once?: { screen: boolean };
  /** Says what to do when there is no error. */
  hints?: boolean;
  /** The buttons of a template that is being made, only to try them: nothing is rolled. */
  preview?: () => Definition;
}

interface SavedBlock {
  block: HTMLElement;
  title: HTMLButtonElement;
  count: HTMLElement;
  list: HTMLElement;
}

export class Roller {
  readonly el: HTMLElement;
  readonly input: HTMLInputElement;
  private readonly status: HTMLElement;
  /** Rolls on the second screen; null where nothing is rolled. */
  private readonly screen: HTMLElement | null;
  private readonly saved: SavedBlock | null;
  /** The buttons of the game that is chosen, over the ones that every game has. */
  private readonly game: HTMLElement;
  private readonly dice: HTMLElement;
  private readonly mods: HTMLElement;
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly options: RollerOptions;
  private switches: { button: HTMLButtonElement; does: Press; sign: HTMLElement }[] = [];
  private explosion: { button: HTMLButtonElement; sign: HTMLElement } | null = null;
  /** What the field had before the button of the coin, and what the button left there. */
  private aside: { was: string; now: string } | null = null;
  /** The template that is drawn: its name, or the buttons of the one of a person. */
  private template: string | null = null;
  private readonly width: ResizeObserver;
  private allSaved = false;
  /** The most a phone gives it, in pixels. */
  private max = Infinity;

  constructor(plugin: FlexDiceRollerPlugin, parent: HTMLElement, options: RollerOptions) {
    this.plugin = plugin;
    this.options = options;
    const el = parent.createDiv({ cls: 'flex-dice-roller-roller' });
    this.el = el;
    this.saved = options.once || options.preview ? null : this.savedBlock(el);
    el.toggleClass('is-preview', options.preview !== undefined);

    const row = el.createDiv({ cls: 'flex-dice-roller-roller__row' });
    const field = row.createDiv({ cls: 'flex-dice-roller-roller__field' });
    const input = field.createEl('input', {
      type: 'text',
      cls: 'flex-dice-roller-input',
      attr: { placeholder: EXAMPLE, 'aria-label': t('dialog.formula'), spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'go' },
    });
    this.input = input;
    input.value = options.formula;
    this.icon(field, 'x', t('dialog.clear'), 'flex-dice-roller-roller__clear', () => {
      this.set('');
      this.focus();
    });
    if (!options.once && !options.preview) this.icon(row, 'star', t('dialog.star'), 'clickable-icon flex-dice-roller-roller__star', () => new FormulaModal(plugin, { formula: input.value.trim() }).open());
    const more = this.icon(row, 'more-horizontal', t('menu.more'), 'clickable-icon flex-dice-roller-roller__more', () => el.toggleClass('is-whole', !el.hasClass('is-whole')));
    more.toggleClass('is-phone-only', true);
    const go = row.createEl('button', { cls: 'mod-cta flex-dice-roller-roller__go', text: t('dialog.roll'), attr: { type: 'button' } });
    // The keyboard of a phone closes only after the click, or the button would move away from the finger.
    go.addEventListener('pointerdown', (e) => e.preventDefault());
    go.addEventListener('click', () => this.roll());
    this.screen = options.once?.screen === false || options.preview ? null : this.icon(row, 'monitor', t('menu.screen'), 'clickable-icon flex-dice-roller-roller__screen', () => this.roll(true));

    this.status = el.createDiv({ cls: 'flex-dice-roller-status', attr: { role: 'status' } });

    this.game = el.createDiv({ cls: 'flex-dice-roller-roller__game' });
    this.dice = el.createDiv({ cls: 'flex-dice-roller-roller__dice' });
    this.mods = el.createDiv({ cls: 'flex-dice-roller-roller__mods' });

    input.addEventListener('input', () => this.edited());
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      this.roll();
    });
    if (Platform.isPhone) {
      // With the keyboard open there is room for the field alone.
      input.addEventListener('focus', () => el.addClass('is-typing'));
      input.addEventListener('blur', () => el.removeClass('is-typing'));
    }
    this.width = new ResizeObserver(() => this.fit());
    this.width.observe(this.saved?.list ?? el);
    plugin.rollers.add(this);
    this.refresh();
  }

  /** The saved formulas, under a title that folds them and apart from the buttons that build a formula. */
  private savedBlock(parent: HTMLElement): SavedBlock {
    const { plugin } = this;
    const block = parent.createDiv({ cls: 'flex-dice-roller-roller__block' });
    const title = block.createEl('button', { cls: 'flex-dice-roller-roller__title', attr: { type: 'button' } });
    setIcon(title.createSpan({ cls: 'flex-dice-roller-card__icon' }), 'chevron-right');
    title.createSpan({ text: t('setting.formulas') });
    const count = title.createSpan({ cls: 'flex-dice-roller-roller__count' });
    title.addEventListener('click', () => {
      // It opens as it was at first, with the formulas that fit.
      this.allSaved = false;
      plugin.foldSaved(!plugin.savedFolded());
    });
    return { block, title, count, list: block.createDiv({ cls: 'flex-dice-roller-roller__saved' }) };
  }

  /** Draws the buttons of the template that is chosen. */
  private drawTemplate(): void {
    const { game, dice, mods, plugin, options } = this;
    const { template: id, templates, notation } = plugin.settings;
    const own = options.preview?.() ?? templates.find((one) => one.id === id);
    const key = own ? JSON.stringify([own.set, own.buttons]) : `${id} ${notation}`;
    if (this.template === key) return;
    this.template = key;
    const words = templateWords();
    const template: Template = own ? makeTemplate(own, words) : templateOf(GAME_IDS.find((one) => one === id) ?? 'basic', words, notation);
    game.empty();
    dice.empty();
    mods.empty();
    this.switches = [];
    this.explosion = null;
    dice.toggleClass('has-d2', template.dice.includes(2));
    for (const faces of template.dice) {
      const explodes = template.explodes(faces);
      const button = dice.createEl('button', { text: `d${faces}`, attr: { type: 'button', 'aria-label': t(explodes ? 'dialog.addExploding' : 'dialog.addDie', { faces }) } });
      if (explodes) setIcon(button.createSpan({ cls: 'flex-dice-roller-roller__sign' }), EXPLOSION);
      button.addEventListener('click', () => this.build((formula, notation) => template.add(formula, faces, notation), { symbols: false, joins: faces === 2, ...(explodes ? { reads: ANY } : {}) }));
    }
    // With no set of dice it goes with the − and the +.
    this.icon(template.dice.length > 0 ? dice : mods, 'delete', t('dialog.back'), '', () => this.build(template.back));
    // The roll of the game, or its dice, are what a small screen shows.
    this.el.toggleClass('has-base', template.buttons.some(({ id: one }) => one === 'base' || one === 'add'));
    for (const does of template.buttons) this.press(game, does);

    this.icon(mods, 'minus', t('dialog.minus'), '', () => this.number(-1));
    this.icon(mods, 'plus', t('dialog.plus'), '', () => this.number(1));
    if (template.explosion) {
      const button = this.icon(mods, EXPLOSION, t('dialog.explode'), '', () => this.explode());
      this.explosion = { button, sign: button.createSpan({ cls: 'flex-dice-roller-roller__state' }) };
    }
  }

  /** The notation that reads the field, and its formula alone, without its marker and its free text. */
  private reading(): { formula: string; notation: NotationName; coin: Faces | null } {
    const { plugin, value } = this;
    const split = splitFormula(value);
    const coin = 'error' in split ? null : split.coin;
    let read = { formula: '', notation: plugin.settings.notation as NotationName, coin };
    editFormula(value, { selected: plugin.settings.notation, known: plugin.names(plugin.activeText()).known, defaults: plugin.defaults() }, (formula, notation) => {
      read = { formula, notation, coin };
      return formula;
    });
    return read;
  }

  /** Adds to the number of the formula. Dice of symbols have none. */
  private number(by: 1 | -1): void {
    if (this.reading().notation === 'narrative') this.say(t('dialog.noNumber'));
    else this.build((formula) => addNumber(formula, by));
  }

  /** Changes how the last die explodes. */
  private explode(): void {
    let done = true;
    this.build((formula, notation) => {
      const made = explode(formula, notation);
      done = made !== null;
      return made ?? formula;
    }, { reads: ANY });
    if (!done && !this.status.hasClass('is-error')) this.say(t('dialog.noExplode'));
  }

  /** Draws a button of the game. */
  private press(parent: HTMLElement, does: Press): void {
    const { id, kinds, text, written } = does;
    const button = parent.createEl('button', { cls: 'flex-dice-roller-roller__switch', attr: { type: 'button' } });
    if (id === 'upgrade') {
      button.addClass('is-upgrade');
      drawKind(button, kinds[0]);
      setIcon(button.createSpan({ cls: 'flex-dice-roller-roller__sign' }), 'arrow-right');
      drawKind(button, kinds[1]);
      button.setAttr('aria-label', upgradeText(kinds[0], kinds[1]));
    } else {
      for (const kind of kinds) drawKind(button, kind);
      button.createSpan({ text: text || (kinds.length > 0 ? kindName(kinds[0]) : id === 'add' || id === 'base' ? written : t(`dialog.${id}`)) });
      if (id === 'add') button.setAttr('aria-label', t('dialog.add', { what: kinds.length > 0 ? kindName(kinds[0]) : `${written}${playedWith(written) ? ` (${playedWith(written)})` : ''}` }));
    }
    const sign = button.createSpan({ cls: 'flex-dice-roller-roller__state' });
    if (id === 'coin') {
      button.addEventListener('click', () => this.coin());
      this.switches.push({ button, does, sign });
      return;
    }
    button.addEventListener('click', () => {
      let state = 'done' as 'done' | 'none' | 'trait';
      this.build((formula, notation) => {
        const made = does.press(formula, notation);
        if (made === null) state = id === 'wild' && needsTrait(formula) ? 'trait' : 'none';
        return made ?? formula;
      }, does);
      if (state === 'trait') this.askTrait(button, does);
      // An error of the formula says more.
      else if (state === 'none' && !this.status.hasClass('is-error')) this.say(t(id === 'wild' ? 'dialog.noTrait' : 'dialog.noD20'));
    });
    this.switches.push({ button, does, sign });
  }

  /**
   * Goes to the next coin, and after the last one takes it out. A coin answers a question, and is not added to other dice:
   * with none in the field it takes the place of the formula, which comes back when the coin goes away.
   */
  private coin(): void {
    const { plugin, value, aside } = this;
    const { formula, coin } = this.reading();
    const has = hasCoin(formula);
    const next = nextCoin(has ? coin : null);
    const was = has ? (aside?.now === value ? aside.was : null) : value;
    let now: string;
    if (next) now = putCoin(has ? value : '1d2', next);
    else if (was !== null) now = was;
    else now = editFormula(putCoin(value, null), { selected: plugin.settings.notation, known: plugin.names(plugin.activeText()).known, defaults: plugin.defaults() }, dropCoins);
    this.set(now);
    this.aside = next && was !== null ? { was, now } : null;
    if (!has && value !== '') this.say(t('dialog.coinAside'));
    this.focus();
  }

  /** A wild die with no die to go with: the trait die is asked for. */
  private askTrait(button: HTMLElement, does: Press): void {
    const menu = new Menu();
    for (const faces of [4, 6, 8, 10, 12]) menu.addItem((item) => item.setTitle(`d${faces}`).setIcon('dices').onClick(() => this.build((formula) => joinFront(wildTest(faces), formula), does)));
    const box = button.getBoundingClientRect();
    menu.showAtPosition({ x: box.left, y: box.bottom }, button.doc);
  }

  private icon(parent: HTMLElement, icon: string, label: string, cls: string, run: () => void): HTMLButtonElement {
    const button = parent.createEl('button', { cls, attr: { type: 'button', 'aria-label': label } });
    setIcon(button, icon);
    button.addEventListener('click', run);
    return button;
  }

  get value(): string {
    return this.input.value.trim();
  }

  /** Puts a formula in the field. */
  set(formula: string): void {
    this.input.value = formula;
    this.edited();
  }

  /** The keyboard goes to the field, but on a touch device only a finger on the field opens it. */
  focus(): void {
    if (!Platform.isMobile) this.input.focus();
  }

  /**
   * Changes the formula with a button. `reads` are the notations that read what the button writes: another one gets a
   * marker. `symbols` says if it writes narrative dice, for a button that writes dice: they and the numbers are never in
   * one formula, so the other kind starts a new one. So does a die after a coin that has words, unless it `joins` it.
   */
  private build(change: (formula: string, notation: NotationName) => string, { reads, symbols, coin = null, joins = coin !== null }: Partial<Pick<Press, 'reads' | 'symbols' | 'coin'> & { joins: boolean }> = {}): void {
    const { plugin, input } = this;
    // The panel stays open while the active note changes, so the known names are read at each click.
    const known = plugin.names(plugin.activeText()).known;
    const reading = { selected: plugin.settings.notation, known, defaults: plugin.defaults() };
    const now = this.reading();
    const other = symbols !== (now.notation === 'narrative') && !(symbols && isCount(now.formula));
    const fresh = symbols !== undefined && now.formula !== '' && (other || (!joins && now.coin !== null && onlyCoins(now.formula)));
    const before = fresh ? '' : input.value.trim();
    // Dice of symbols have no marker and no text after them.
    const after = symbols ? change(fresh ? '' : now.formula, now.notation) : editFormula(before, reading, change);
    const marked = reads && after !== before ? markFor(after, reading, reads, before) : after;
    const split = splitFormula(marked);
    // The faces are of no use without their coin.
    if ('error' in split) this.set(marked);
    else if (!hasCoin(split.formula)) this.set(split.coin ? putCoin(marked, null) : marked);
    else this.set(coin && after !== before ? putCoin(marked, coin) : marked);
    if (fresh && !this.status.hasClass('is-error')) this.say(t('dialog.fresh'));
    this.focus();
  }

  private edited(): void {
    this.options.changed?.();
    this.check();
  }

  /** Checks the field and says what is wrong. True when it can be rolled. */
  check(): boolean {
    const { plugin, value } = this;
    const { formula, notation, coin } = this.reading();
    for (const { button, does, sign } of this.switches) {
      if (does.id === 'coin') {
        const on = coin !== null && hasCoin(formula);
        const faces = on ? coinWords(plugin.coin(coin)) : '';
        sign.setText(faces);
        button.setAttr('aria-label', on ? `${t('dialog.coin')}: ${faces}` : t('dialog.coin'));
        button.toggleClass('is-active', on);
        button.setAttr('aria-pressed', String(on));
        continue;
      }
      const on = does.on(formula, notation);
      const times = does.times(formula);
      sign.setText(times > 0 ? String(times) : '');
      button.toggleClass('is-active', on);
      // The ones that only add do not stay pressed.
      if (!['add', 'upgrade', 'normalDie', 'hungerDie'].includes(does.id)) button.setAttr('aria-pressed', String(on));
    }
    if (this.explosion) {
      const { button, sign } = this.explosion;
      const state = explosionOf(formula, notation) ?? 'off';
      sign.setText(EXPLOSION_SIGNS[state]);
      button.toggleClass('is-active', state !== 'off');
      button.setAttr('aria-label', state === 'off' ? t('dialog.explode') : `${t('dialog.explode')}: ${t(`dialog.explode.${state}`)}`);
    }
    const problem = value === '' ? null : formulaProblem(value, plugin.settings.notation, plugin.names(plugin.activeText()).known, plugin.defaults());
    this.say(problem ?? (this.options.hints ? t(value === '' ? 'dialog.hintEmpty' : 'dialog.hintReady') : ''), problem !== null);
    return value !== '' && problem === null;
  }

  say(text: string, error = false): void {
    this.status.setText(text);
    this.status.toggleClass('is-error', error);
  }

  /** `screen`: the players see it too. */
  roll(screen = false): void {
    // The dice of the last click are still in the air: this one only shows them.
    if (this.plugin.tray.skip(this) || !this.check()) return;
    // The result shows where the keyboard of a phone is.
    if (Platform.isMobile) this.input.blur();
    this.options.roll(this.value, screen);
  }

  /** The settings changed: the saved formulas are drawn again, and the buttons when the template is another. */
  refresh(): void {
    this.checkScreen();
    this.drawTemplate();
    this.check();
    this.drawSaved();
  }

  /** The button of the second screen is there only while something can be shown. */
  checkScreen(): void {
    this.screen?.toggleClass('is-absent', !this.plugin.screen.there);
  }

  private drawSaved(): void {
    const { saved, plugin } = this;
    if (!saved) return;
    const { block, title, count, list } = saved;
    const formulas = plugin.savedFormulas();
    const folded = plugin.savedFolded();
    block.toggleClass('is-empty', formulas.length === 0);
    block.toggleClass('is-folded', folded);
    title.setAttr('aria-expanded', String(!folded));
    count.setText(String(formulas.length));
    list.empty();
    for (const { name, label, formula } of formulas) {
      const button = list.createEl('button', { text: label, attr: { type: 'button', title: formula } });
      button.addEventListener('click', () => {
        this.set(formula);
        this.roll();
      });
      const menu = (at: { x: number; y: number }) => {
        new Menu()
          .addItem((item) => item.setTitle(t('saved.put')).setIcon('text-cursor-input').onClick(() => {
            this.set(formula);
            this.focus();
          }))
          .addItem((item) => item.setTitle(t('saved.edit')).setIcon('pencil').onClick(() => new FormulaModal(plugin, { name, label, formula }).open()))
          .addItem((item) => item.setTitle(t('saved.delete')).setIcon('trash-2').onClick(() => plugin.deleteFormula(name)))
          .showAtPosition(at, button.doc);
      };
      onLongPress(button, () => {
        const box = button.getBoundingClientRect();
        menu({ x: box.left, y: box.bottom });
      });
      button.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const box = button.getBoundingClientRect();
        menu(e.clientX === 0 && e.clientY === 0 ? { x: box.left, y: box.bottom } : { x: e.clientX, y: e.clientY });
      });
    }
    this.fit();
    this.limit(this.max);
  }

  /** Shows the saved formulas that fit in the rows they have, and how many are left. */
  private fit(): void {
    const saved = this.saved?.list;
    if (!saved || saved.offsetWidth === 0) return;
    saved.querySelector('.is-more')?.remove();
    const buttons = Array.from(saved.children) as HTMLElement[];
    for (const button of buttons) button.removeClass('is-left');
    if (this.allSaved) return;
    const rows = Platform.isPhone ? 1 : 2;
    /** Is the element past the rows? They all have the height of the first one. */
    const past = (el: HTMLElement) => buttons.length > 0 && el.offsetTop - buttons[0].offsetTop > (rows - 0.5) * buttons[0].offsetHeight + (rows - 1) * 4;
    let shown = buttons.findIndex(past);
    if (shown < 0) return;
    const more = saved.createEl('button', { cls: 'is-more', attr: { type: 'button', 'aria-label': t('view.showAll') } });
    more.addEventListener('click', () => {
      this.allSaved = true;
      this.fit();
    });
    for (const button of buttons.slice(shown)) button.addClass('is-left');
    do {
      more.setText(`+${buttons.length - shown}`);
      if (!past(more) || shown <= 1) break;
      buttons[--shown].addClass('is-left');
    } while (shown > 1);
    more.setText(`+${buttons.length - shown}`);
  }

  /** On a phone the roller takes at most `max` pixels: past that, its last row goes into the "…". */
  limit(max: number): void {
    const { el } = this;
    this.max = max;
    if (!Platform.isPhone || el.hasClass('is-typing')) return;
    el.removeClass('is-short');
    if (el.offsetHeight > max) el.addClass('is-short');
  }

  close(): void {
    this.width.disconnect();
    this.plugin.rollers.delete(this);
  }
}
