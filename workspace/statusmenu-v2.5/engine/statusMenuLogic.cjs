// test-status-menu-v2-5 StatusMenu Engine
// Written ONCE by MvuStatMenuBuilder as a starter; from here on this file is yours. The formatters
// the layout's cells compute live in layoutFormatters.cjs, which the builder rewrites on
// every export and which loads before this file (pack.json engineOrder): they reach this file as
// LAYOUT_FORMATTERS. Actions, their inputs, and any formatter you write by hand live here.
//
// The engine DECLARES its version and exports it. mvu-helper reads it off the running module,
// and off this same line when checking a pack that is not loaded yet, so it must stay a STRING
// LITERAL. Bump it on every change; it is reported and logged, never compared.
const ENGINE_VERSION = "v0.1.0";
//
// Formatters are (stat, root, scopePath) => value and PURE: `stat` is the raw subtree at
// `scopePath` — the cell's collection item, its block's object, or the whole state outside a
// block — and `root` the whole stat_data. `itemKey` is the key of the collection item a cell
// draws (`Classmate.Airi` → "Airi"). They never write — a menu write is an action returning
// patches.
//
// Two generic sections follow the read helpers, knowing nothing of any game: MENU_DISPLAYS, the
// display kit a formatter written here draws a display with, and MENU_ACTIONS, the four actions
// every menu has, which work as they are. They are yours like the rest of the file: extend them,
// replace one of the four by writing it again in HAND_ACTIONS, or delete them. No export writes
// them again.
const isTuple = (v) => Array.isArray(v) && v.length >= 2 && typeof v[1] === 'string';

const getRaw = (obj, path, def) => {
    if (!obj) return def;
    if (!path) return obj;
    let cur = obj;
    for (const seg of String(path).split('.')) {
        if (cur === undefined || cur === null) return def;
        cur = cur[seg];
    }
    return (cur === undefined || cur === null) ? def : cur;
};

const getV = (obj, path, def) => {
    const val = getRaw(obj, path, def);
    return isTuple(val) ? val[0] : val;
};

const getL = (obj, path, def) => {
    const val = getRaw(obj, path, def);
    return isTuple(val) ? val[1] : def;
};

// The key of the collection item a formatter is drawing. `scopePath` is the path `stat` was read
// from; in a block mapped to a collection that is the block's path plus the item's key
// (`Classmate.Airi`), so the key is whatever follows the block's path. undefined in a block mapped to
// one object, and outside every block.
const itemKeyOf = (scopePath, blockPath) => {
    const prefix = String(blockPath || '') + '.';
    const path = String(scopePath || '');
    return blockPath && path.startsWith(prefix) ? path.slice(prefix.length) : undefined;
};

// ── The display kit ───────────────────────────────────────────────────────────────────────────────
// How a formatter written here draws a display, for a block the builder's cards cannot describe: the markup of a row,
// a section and a bar, marked text, and the escaping every value passes through on its way in. One name,
// MENU_DISPLAYS; its helpers stay inside, so they never collide with the rest of the engine.
//
// The menu writes a formatter's answer with innerHTML, and a click on any element carrying data-action posts that
// action, so a value written into this markup unescaped could run script or plant a button that writes game state.
// Every function here therefore takes VALUES as plain text and escapes them itself; a parameter that takes markup is
// named ...Html and only ever receives what another function here returned. A row marked rich text is escaped the
// same way, then its bare formatting tags (RICH_TEXT_TAGS, with no attribute) are restored, for the fields a card asks
// the AI to write as HTML lists: no attribute survives, so no handler, style or data-action can. The markup carries
// the classes of MvuStatMenuBuilder's vocabulary and the attributes a <meter> needs, never an inline style: the
// builder's design layer draws it, as it draws the builder's own cards.
//
// mark(text, colour) colours text as a cell's formula does: a tone (success, warning, danger, neutral, accent) or a
// colour the project's palette declares. The builder writes a hex code's rule only for the hex codes the cells'
// formulas use, so text marked here with a hex code draws in no colour of its own.
const MENU_DISPLAYS = (() => {
    const MISSING_VALUE = '???';

    /** Text made safe to place in markup, in an element or in a quoted attribute. */
    const escapeHtml = (value) => String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    // The formatting a rich-text value keeps: these tags, bare, in any case; <br/> and <br /> count as <br>.
    const RICH_TEXT_TAGS = ['ul', 'ol', 'li', 'p', 'br', 'b', 'strong', 'i', 'em'];
    const ESCAPED_RICH_TEXT_TAG = new RegExp('&lt;(/?)(' + RICH_TEXT_TAGS.join('|') + ')\\s*/?&gt;', 'gi');

    /** Text escaped whole, then its bare RICH_TEXT_TAGS restored. */
    const richTextHtml = (text) => escapeHtml(text).replace(ESCAPED_RICH_TEXT_TAG, (tag, slash, name) => '<' + slash + name.toLowerCase() + '>');

    /** A state value as the words a display shows: a [value, label] pair shows its value; a value that is missing,
     *  empty or not a plain value shows MISSING_VALUE. */
    const displayText = (value) => {
        const bare = Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string' ? value[0] : value;
        if (bare === undefined || bare === null || bare === '') return MISSING_VALUE;
        if (typeof bare === 'string' || typeof bare === 'number' || typeof bare === 'boolean') return String(bare);
        return MISSING_VALUE;
    };

    /** A state value as a finite number, or null. */
    const numberOf = (value) => {
        const bare = Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string' ? value[0] : value;
        const number = typeof bare === 'number' ? bare : (typeof bare === 'string' && bare.trim() !== '' ? Number(bare) : NaN);
        return Number.isFinite(number) ? number : null;
    };

    /** One label and its value. isAlert marks a value that asks for the player's attention; isRichText keeps the
     *  value's bare formatting tags. */
    const row = (label, value, { isAlert = false, isRichText = false } = {}) => '<div class="statusmenu-row">'
        + '<dt class="statusmenu-row-label">' + escapeHtml(label) + '</dt>'
        + '<dd class="statusmenu-row-value' + (isAlert ? ' is-alert' : '') + '">'
        + (isRichText ? richTextHtml(displayText(value)) : escapeHtml(displayText(value))) + '</dd>'
        + '</div>';

    /** Rows, as one description list. */
    const rows = (rowsHtml) => '<dl class="statusmenu-rows">' + rowsHtml.join('') + '</dl>';

    /** A titled part of a display. */
    const section = (title, bodyHtml) => '<section class="statusmenu-section">'
        + '<h4 class="statusmenu-section-title">' + escapeHtml(title) + '</h4>' + bodyHtml + '</section>';

    // The colours a bar can take: the design's bar colours, each a class of the vocabulary's bar family
    // (statusmenu-bar-<colour>), which the design fills and a palette may set again as --statusmenu-bar-<colour>.
    const BAR_COLOURS = ['red', 'green', 'blue', 'cyan', 'orange', 'yellow', 'purple', 'pink', 'brown', 'darkgreen'];

    /** A current-of-maximum bar in one of BAR_COLOURS: its label, the two numbers as written, and a <meter> filled to
     *  the share. A maximum that is missing or not above zero draws the bar empty. */
    const bar = (label, current, maximum, colour) => {
        if (!BAR_COLOURS.includes(colour)) throw new Error('a bar\'s colour is one of ' + BAR_COLOURS.join(', ') + ', not "' + colour + '"');
        const top = numberOf(maximum);
        const hasRange = top !== null && top > 0;
        const filled = hasRange ? Math.min(Math.max(numberOf(current) ?? 0, 0), top) : 0;
        return '<div class="statusmenu-bar statusmenu-bar-' + colour + '">'
            + '<div class="statusmenu-bar-head">'
            + '<span class="statusmenu-bar-label">' + escapeHtml(label) + '</span>'
            + '<span class="statusmenu-bar-value">' + escapeHtml(displayText(current)) + ' / ' + escapeHtml(displayText(maximum)) + '</span>'
            + '</div>'
            + '<meter class="statusmenu-bar-meter" min="0" max="' + escapeHtml(hasRange ? top : 1) + '" value="' + escapeHtml(filled) + '"'
            + ' aria-label="' + escapeHtml(label) + '"></meter>'
            + '</div>';
    };

    /** One display: what a block formatter returns, whole. */
    const display = (partsHtml) => '<div class="statusmenu-display">' + partsHtml.join('') + '</div>';

    // mark(text, colour): the text, escaped, in a colour: one of the palette's tones (success, warning, danger,
    // neutral, accent), a name the palette declares as --statusmenu-mark-<name>, or a hex code, #rgb or #rrggbb.
    const markColourName = (colour) => {
        const text = String(colour == null ? '' : colour).trim().toLowerCase();
        const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
        if (hex) return 'rgb-' + (hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1]);
        return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text) && !text.startsWith('rgb-') ? text : '';
    };

    const mark = (text, colour) => {
        const name = markColourName(colour);
        if (!name) {
            throw new Error('mark: "' + colour + '" is not a colour: give a tone (success, warning, danger, neutral, accent), '
                + 'a name the palette declares, or a hex code such as #a335ee');
        }
        const shown = String(text == null ? '' : text).replace(/[&<>"']/g, (character) => '&#' + character.charCodeAt(0) + ';');
        return '<span class="statusmenu-mark statusmenu-mark-' + name + '">' + shown + '</span>';
    };

    return { MISSING_VALUE, BAR_COLOURS, RICH_TEXT_TAGS, escapeHtml, richTextHtml, displayText, row, rows, section, bar, display, mark };
})();

// ── The four actions every menu has ───────────────────────────────────────────────────────────────
// The builder's runtime posts these four from its own pieces, so a menu's popup, checkbox and portrait write from its
// first export; every other action is the game's own. Written once and knowing nothing of any game, they are also
// what a game's own actions are built from: a draft of the state, changed in place, then turned into the patches the
// host applies. One name, MENU_ACTIONS, with its helpers inside.
//
// An action is (args, root) => patches: args is what the menu posted, root the host's read-only snapshot of
// stat_data. Each action here copies the state (draftOf), changes the copy by its rule, and returns
// patchesBetween(root, draft): a set for each member that changed and a delete for each one that went. So no action
// builds a patch by hand, and a [value, label] pair keeps its label, since withValue changes only the value. A rule
// that refuses throws an Error, whose message the menu shows.
//
// The four, and the runtime's piece that posts each:
//   setValue        a checkbox: { path, value }. The member exists, holds a plain value, and keeps its type.
//   setPortrait     a portrait's change dialog: { path, url }. The member holds text; the URL is http or https, or
//                   empty when the menu keeps a local upload instead.
//   deleteListItem  a row's delete: { listPath, itemKey }. The list holds the item.
//   editListItem    the detail form's Save: { listPath, itemKey, fields }, each field the text the player left in it.
//                   A field the record holds takes that text typed as its current value is: a number stays a number,
//                   a flag a flag, a list or record is JSON, anything else text. A field the record does not hold is
//                   never added, so the Name a flattened list's form shows, made from the item's key, is dropped.
// A game adds its rules to the two list actions through one hook, onListChange(draft, change). It is called with
// { listPath, itemKey, before, after } once the item is deleted (after is undefined) or edited, and changes the
// draft further or throws to refuse.
const MENU_ACTIONS = (() => {
    const isTuple = (value) => Array.isArray(value) && value.length >= 2 && typeof value[1] === 'string';
    const isRecord = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
    const hasOwn = (record, key) => Object.prototype.hasOwnProperty.call(record, key);

    /** A member's bare value: a [value, label] pair gives its value. */
    const valueOf = (member) => (isTuple(member) ? member[0] : member);

    /** The member with a new bare value; a [value, label] pair keeps its label. */
    const withValue = (member, value) => (isTuple(member) ? [value, ...member.slice(1)] : value);

    /** A copy of the state for an action to change; the host's snapshot is never changed. */
    const draftOf = (root) => JSON.parse(JSON.stringify(root));

    /** The patches that turn before into after. Records are compared key by key; anything else, a [value, label]
     *  pair or a list included, is set whole. A changed key holding a "." is refused, since no patch path can
     *  address it. */
    const patchesBetween = (before, after, path = '') => {
        const pathTo = (key) => {
            if (key.includes('.')) throw new Error('"' + key + '"' + (path ? ' in "' + path + '"' : '') + ' holds a ".", which no menu patch can address');
            return path ? path + '.' + key : key;
        };
        const patches = [];
        for (const key of Object.keys(before)) {
            if (!hasOwn(after, key)) patches.push({ op: 'delete', path: pathTo(key) });
        }
        for (const [key, value] of Object.entries(after)) {
            const old = hasOwn(before, key) ? before[key] : undefined;
            if (JSON.stringify(old) === JSON.stringify(value)) continue;
            if (isRecord(old) && isRecord(value)) patches.push(...patchesBetween(old, value, pathTo(key)));
            else patches.push({ op: 'set', path: pathTo(key), value });
        }
        return patches;
    };

    /** args[name], a text that is not empty; refused otherwise. */
    const requireText = (args, name) => {
        if (typeof args[name] !== 'string' || !args[name]) throw new Error('args.' + name + ' must be a non-empty string');
        return args[name];
    };

    /** The record holding the member at path, and the member's key; what names the member when it is missing. */
    const memberAt = (state, path, what) => {
        const keys = path.split('.');
        const key = keys.pop();
        let holder = state;
        for (const step of keys) holder = isRecord(holder) && hasOwn(holder, step) ? holder[step] : undefined;
        if (!isRecord(holder) || !hasOwn(holder, key)) throw new Error(what + ' "' + path + '" is not in this state');
        return { holder, key };
    };

    /** The list at listPath and its item itemKey. */
    const listItemAt = (state, listPath, itemKey) => {
        const { holder, key } = memberAt(state, listPath, 'the list');
        const list = holder[key];
        if (!isRecord(list)) throw new Error('"' + listPath + '" is not a list');
        if (!hasOwn(list, itemKey)) throw new Error('"' + itemKey + '" is not in "' + listPath + '"');
        return { list, item: list[itemKey] };
    };

    /** The text the player left in a field, typed as the field's current value is. Text that cannot be read so
     *  refuses the edit, naming the field. */
    const typedLike = (current, text, field) => {
        const written = text === undefined || text === null ? '' : String(text);
        if (typeof current === 'number') {
            const number = Number(written.trim());
            if (!written.trim() || !Number.isFinite(number)) throw new Error('"' + field + '" must be a number, got ' + JSON.stringify(written));
            return number;
        }
        if (typeof current === 'boolean') {
            if (written.trim() === 'true' || written.trim() === 'false') return written.trim() === 'true';
            throw new Error('"' + field + '" must be true or false, got ' + JSON.stringify(written));
        }
        if (current !== null && typeof current === 'object') {
            try { return JSON.parse(written); }
            catch (error) { throw new Error('"' + field + '" must be JSON: ' + error.message); }
        }
        return written;
    };

    /** The four actions every menu has, with the game's hook on the two list actions. */
    const genericActions = ({ onListChange = () => {} } = {}) => ({
        setValue(args, root) {
            const path = requireText(args, 'path');
            if (!hasOwn(args, 'value')) throw new Error('args.value is required');
            const draft = draftOf(root);
            const { holder, key } = memberAt(draft, path, 'the member');
            const current = valueOf(holder[key]);
            if (current === null || typeof current === 'object') throw new Error('"' + path + '" holds no plain value to set');
            if (typeof args.value !== typeof current || (typeof current === 'number' && !Number.isFinite(args.value))) {
                throw new Error('"' + path + '" holds a ' + typeof current + ', so it takes only a ' + typeof current + ', got ' + JSON.stringify(args.value));
            }
            holder[key] = withValue(holder[key], args.value);
            return patchesBetween(root, draft);
        },

        setPortrait(args, root) {
            const path = requireText(args, 'path');
            if (typeof args.url !== 'string') throw new Error('args.url must be a string, empty when the menu keeps a local upload');
            const url = args.url.trim();
            if (url && !/^https?:\/\//i.test(url)) throw new Error('a portrait is an http or https URL, got ' + JSON.stringify(url));
            const draft = draftOf(root);
            const { holder, key } = memberAt(draft, path, 'the portrait');
            if (typeof valueOf(holder[key]) !== 'string') throw new Error('"' + path + '" holds no text, so it is no portrait');
            holder[key] = withValue(holder[key], url);
            return patchesBetween(root, draft);
        },

        deleteListItem(args, root) {
            const listPath = requireText(args, 'listPath');
            const itemKey = requireText(args, 'itemKey');
            const draft = draftOf(root);
            const { list, item } = listItemAt(draft, listPath, itemKey);
            delete list[itemKey];
            onListChange(draft, { listPath, itemKey, before: item, after: undefined });
            return patchesBetween(root, draft);
        },

        editListItem(args, root) {
            const listPath = requireText(args, 'listPath');
            const itemKey = requireText(args, 'itemKey');
            if (!isRecord(args.fields)) throw new Error('args.fields must be a record of field and text');
            const draft = draftOf(root);
            const { item } = listItemAt(draft, listPath, itemKey);
            if (!isRecord(item)) throw new Error('"' + itemKey + '" in "' + listPath + '" is not a record, so it has no fields');
            const before = draftOf(item);
            for (const [field, text] of Object.entries(args.fields)) {
                if (hasOwn(item, field)) item[field] = typedLike(item[field], text, field);
            }
            onListChange(draft, { listPath, itemKey, before, after: item });
            return patchesBetween(root, draft);
        },
    });

    return { isRecord, hasOwn, valueOf, withValue, draftOf, patchesBetween, requireText, memberAt, listItemAt, genericActions };
})();

// The helpers a game's own action is built from.
const { isRecord, hasOwn, valueOf, withValue, draftOf, patchesBetween, requireText, memberAt, listItemAt, genericActions } = MENU_ACTIONS;

// -- DOES THIS MENU FIT THE GAME IT WAS DROPPED ON? --------------------------------
// mvu-helper never checks. It installs whatever pair the user chose and runs both, so the
// pairing is the USER'S and judging the fit is YOURS, here, in this file. `targetsPackId`
// in pack.json is a label shown while picking; nothing matches on it.
//
// MvuHelper.engineInfo() answers { name, type, version, packId, exposes } for the hosted
// GameLogic Engine: WHICH GAME (name), WHICH FAMILY (type), and WHICH stat_data contracts
// it publishes (exposes). Two engines can both be the same family and still keep equipment
// in different places, so the family word alone is never the check — `exposes` is what a
// question about PATHS gets asked against.
//
// A card may host NO GameLogic Engine at all (a card of standalone plugins is a real card),
// and a game that declares no type reads the same way. Both arrive as null, and null is
// UNKNOWN — never a match, and never a refusal on its own.
//
// WARN, DO NOT REFUSE. A menu that switches itself off leaves the player a blank panel and
// no reason; a menu that renders with a warning can be debugged.
//
//     const BUILT_FOR = 'RPG';               // the family this menu was written against
//     const info = (typeof MvuHelper !== 'undefined' && MvuHelper.engineInfo)
//         ? MvuHelper.engineInfo() : null;   // no host read = no engine = UNKNOWN
//     const type = info && info.type;
//     if (type === null || type === undefined) {
//         warnOnce('no engine type declared (' + ((info && info.name) || 'no game engine')
//             + ') — rendering anyway, paths unverified');
//     } else if (type !== BUILT_FOR) {
//         warnOnce('built for ' + BUILT_FOR + '; hosted: ' + type + ' (' + info.name + ')');
//     }
//     const exposes = (info && info.exposes) || {};
//     if (!exposes['equipment@1']) warnOnce('equipment@1 not exposed — Items stays raw');
//
// warnOnce is yours to write (a Set of messages already logged) — one line per problem,
// not one per render.

// Formatters written by hand, beside the layout's: a cell names one in the builder's card editor
// (Advanced Logic, Formatter), and its answer is what the cell shows. A name the layout also
// computes is refused when the engine loads: two definitions of one cell's formatter would leave
// one of them silently dead. One that draws a block the builder's cards cannot describe answers a
// display made with MENU_DISPLAYS:
//     worldBrief(stat, root) {
//         const { display, section, rows, row } = MENU_DISPLAYS;
//         return display([section('World', rows([row('Location', getRaw(root, 'World.Location')), row('Weather', getRaw(root, 'World.Weather'))]))]);
//     },
const HAND_FORMATTERS = {
};
for (const name of Object.keys(HAND_FORMATTERS)) {
    if (Object.prototype.hasOwnProperty.call(LAYOUT_FORMATTERS, name)) {
        throw new Error('formatter "' + name + '" is written by hand in statusMenuLogic.cjs AND computed by the layout (layoutFormatters.cjs) — rename the hand-written one');
    }
}

// The game's rules on the two list actions: called once a list's item is deleted (change.after is
// undefined) or edited, with the draft the action is changing, to change it further or throw an
// Error to refuse. change is { listPath, itemKey, before, after }.
const onListChange = (draft, change) => {
};

// Actions written by hand: what the layout's buttons and row verbs name, and any of the four
// written again, which then replaces it. Actions are the WRITE half (authority §9.4): named
// entries a menu button invokes through the host dispatcher. Each is (args, root) => patches —
// args is what the button posted (its static args plus scopePath, the block item it sits in, ''
// at root) and root the whole stat_data snapshot. Return an ARRAY of
// { op: 'set' | 'delete', path: 'A.B.C', value? }: the host applies it through the MVU rail,
// and one malformed patch refuses the whole action. Actions never write directly.
// Formatters read; actions write; nothing else.
//
// ▲ A PATCH REPLACES THE WHOLE MEMBER, so a LABELLED value keeps its label or the write is
// refused. Many state members are [value, label] pairs; setting a bare value there is a SHAPE
// change, the card's schema turns it down, and the old value stays, while the host still logs
// the op it sent. Build the write as the four do: change a draft of the state (withValue keeps
// the label) and return the patches between the state and the draft:
//     exampleAction(args, root) {
//         const draft = draftOf(root);
//         const { holder, key } = memberAt(draft, 'Mainchar.Money', 'the money');
//         holder[key] = withValue(holder[key], Number(valueOf(holder[key])) + (Number(args.amount) || 1));
//         return patchesBetween(root, draft);
//     },
const HAND_ACTIONS = {
};

module.exports = {
    ENGINE_VERSION,
    formatters: { ...LAYOUT_FORMATTERS, ...HAND_FORMATTERS },
    actions: { ...genericActions({ onListChange }), ...HAND_ACTIONS },
};
