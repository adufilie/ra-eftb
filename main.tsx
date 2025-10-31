import { groupBy, parseFile } from "./util";

const title = "Eyes for the Blind (for Rogue Adventure v3.9)";

const MODE_CLASSIC = "Classic";
const MODE_HELL = "Hell";
const MODE_VOID = "Void";
const MODE_TOWER = "Tower";
const MODE_TOURNAMENT = "Tournament";
const ALL_MODES = [MODE_CLASSIC, MODE_HELL, MODE_VOID, MODE_TOWER, MODE_TOURNAMENT];
//const initialState = {mode: MODE_CLASSIC, worldId: "forest", groupId: 0, inferno: 0, weakened: false};
const initialState = { mode: MODE_CLASSIC, worldId: "friend", groupId: 155, inferno: 0, weakened: false, taunted: false };
const numberedWorlds = [
  ["forest", "swamp"],
  ["water", "desert", "mountainpass", "void1"],
  ["lostworld", "volcano", "runicdungeon", "void2"],
  ["reignofdead", "landofdragons", "landofgiants", "void3"],
  ["lostcathedral", "infestedlair", "void4"],
];
const secretWorlds = [
  "secret_mushroom",
  "secret_goblin",
  "secret_temple",
  "secret_pyramid",
  "secret_ice",
  "secret_cave",
  "secret_lava",
  "secret_steam",
  "secret_mausoleum",
  "secret_nest",
  "secret_sky",
  "secret_mine",
  "secret",
  "halloween",
];
const preferredWorldOrder = [
  "friend",
  "tower_entrance",
  "tower",
  "random",
  ...[].concat(...numberedWorlds),
  ...secretWorlds,
];
const voidWorlds = ["void1", "void2", "void3", "void4"];
const towerWorlds = [
  "tower_entrance", "tower", "random",
  "forest", "swamp",
  "water", "desert", "mountainpass",
  "lostworld", "volcano", "runicdungeon",
  "reignofdead", "landofdragons", "landofgiants"
];
const tournamentWorlds = [
  "forest", "swamp",
  "water", "desert", "mountainpass",
  "lostworld", "volcano", "runicdungeon",
  "reignofdead", "landofdragons", "landofgiants",
  "tournamentfinal"
];
const ERROR = ">ERROR<";

// [name, [mode, id, inferno, turn, isWeakened, isDoubleAttack], expectedAttack]
let attackTests = [
  ["Purple Dragon", [MODE_TOWER, 125, 1675, 1, false, false], 643],
  ["Black Dragon", [MODE_TOWER, 127, 1675, 1, false, false], 1200],
  ["Frost Phoenix", [MODE_TOWER, 286, 1691, 1, false, false], 476],
  ["Skeleton King", [MODE_HELL, 88, 72, 9, false, false], 61],
  //    ["Forest Goblin", [165, 68, 2, false, false], 4],
  //    ["Forest Goblin", [165, 68, 2, true, false], 3],
  //  ["Queen", [131, 69, 1, false, false], 26],
  //  ["Bishop", [130, 69, 1, false, false], 24],
  //  ["Saurus King (1st Form)", [70, 68, 3, false, false], 29],
  /*
      ["Forest Sprite", [1, 21, 1, true, false], 9],
      ["Forest Sprite", [1, 21, 5, true, false], 10],
      ["Grey Wolf", [11, 24, 1, true, false], 11],
      ["Grey Wolf", [11, 24, 5, true, false], 12],
      ["Tyrannosaurus", [71, 10, 6, true, true], 25],
      ["Saurus King", [73, 10, 5, true, true], 39],
      ["Grey Drake", [116, 10, 3, true, true], 17],
      ["Gorilla King", [17, 55, 2, true, false], 20],
      ["Gorilla King", [17, 55, 3, true, false], 39],
      ["Gorilla King", [17, 55, 4, true, false], 78],
      ["Gorilla King", [17, 55, 5, true, false], 157],
      ["Gorilla King", [17, 55, 2, false, false], 28],
      ["Gorilla King", [17, 55, 3, false, false], 56],
      ["Zombie", [78, 15, 5, true, false], 13],
      ["Giant Octopus", [35, 17, 1, false, true], 36],
      ["Giant Octopus", [35, 17, 3, true, false], 13],
      ["Void Absorber", [147, 39, 5, true, false], 28],
      ["Black Fury", [120, 30, 9, false, false], 25],
  */
];
// [name, inferno, hp]
const hpTests = [
  [MODE_CLASSIC, "Queen", 69, 1580],
  [MODE_CLASSIC, "Bishop", 69, 790],
  [MODE_CLASSIC, "Saurus King (1st Form)", 68, 819],
];
// [name, inferno, shield]
const shieldTests = [
  [MODE_CLASSIC, "Skeleton Elite", 72, 47],
  //    ["Void Guard", 68, 30],
  //    ["Undead Champion", 68, 42],
];
// [name, inferno, heal]
const healTests = [
  [MODE_CLASSIC, "Skeleton Mage", 72, 49],
];
function isWorld1(mode, enemy) {
  if (mode == MODE_TOWER)
    return false;
  if (mode == MODE_VOID)
    return enemy.world == voidWorlds[0];
  return ['forest', 'swamp', 'secret_goblin', 'secret_mushroom'].includes(enemy.world);
}
function capInferno(inferno, max) {
  return Math.min(Number(inferno), max);
}

function computeAttack(mode, enemy, inferno, turn, isWeakened, isDoubleAttack) {
  let a = Number(enemy.attack);

  if (mode == MODE_TOWER) {
    a += Math.floor(0.5 * Number(inferno) / 2 * Math.max(1, a / 10));
  }
  else if (isWorld1(mode, enemy)) {
    const { scale, max } = mode == MODE_VOID ? { scale: 0.5, max: 5 } : { scale: 0.2, max: 10 };
    a += Math.floor(scale * capInferno(inferno, max));
  }
  else {
    const i = enemy.innate == 'mimic' ? capInferno(inferno, 5) : Number(inferno);
    a += Math.floor(0.5 * i);
  }

  if (enemy.innate == "banana_power" && turn > 1) {
    if (turn >= 3) a *= 2;
    if (turn >= 4) a *= 2;
    if (turn >= 5) a *= 2;
    if (turn >= 7) a *= 2;
  }
  else if (enemy.innate == "black_hole") {
    // no change
  }
  else {
    if (enemy.innate == "absorbe") {
      a += 5 * (turn - 1);
    }
    if (enemy.innate == "third_ring" && turn > 3) {
      a *= 3;
    }
    if (mode == MODE_HELL) {
      a += Math.floor(turn / 3);
    }
    else {
      a += Math.floor((turn + 1) / 10);
    }
    if (enemy.innate == "wild_growth") {
      a += turn;
    }
    if (enemy.innate == "flame_power" || enemy.innate == "ice_power") {
      a += Math.floor(turn / 2) * 3;
    }
  }

  if (isDoubleAttack) {
    a *= 2;
  }

  if (isWeakened && !["repulsive_toxin", "dispel_magic", "weak_immunity"].includes(enemy.innate)) {
    a -= Math.round(a * 0.3);
  }

  return a;
}
function computeHp(mode, enemy, inferno) {
  let hp = Number(enemy.life);
  if (["absorbe", "help"].includes(enemy.innate))
    return hp;

  if (enemy.innate == 'mimic')
    inferno = capInferno(inferno, 5);

  if (mode == MODE_TOWER) {
    hp = Math.floor(hp * (1 + 0.1 * Number(inferno) / 2));
  }
  else if (isWorld1(mode, enemy)) {
    const { scale, max } = mode == MODE_VOID ? { scale: 0.1, max: 5 } : { scale: 0.05, max: 10 };
    hp = Math.floor(hp * (1 + scale * capInferno(inferno, max)));
  }
  else {
    hp = Math.floor(hp * (1 + 0.1 * Number(inferno)));
  }

  if (enemy.innate == "lava_eater") {
    hp = Math.min(hp, 300);
  }
  if (enemy.innate == "damage_block")
    hp = Math.min(hp, 50);
  return hp;
}
function computeShield(mode, enemy, inferno) {
  if (isWorld1(mode, enemy)) {
    const { divisor, max } = mode == MODE_VOID ? { divisor: 2, max: 5 } : { divisor: 3, max: 10 };
    return Math.floor(Number(enemy.armor) + capInferno(inferno, max) / divisor);
  }
  else
    return Math.floor(Number(enemy.armor) + Number(inferno) / 2);
}
function computeHeal(mode, enemy, inferno) {
  if (isWorld1(mode, enemy)) {
    const { divisor, max } = mode == MODE_VOID ? { divisor: 2, max: 5 } : { divisor: 3, max: 10 };
    return Math.floor(Number(enemy.heal) + capInferno(inferno, max) / divisor);
  }
  else
    return Math.floor(Number(enemy.heal) + Number(inferno) / 2);
}

class App extends React.Component {
  constructor(props) {
    super(props);
    this.onChange = this.onChange.bind(this);
    this.arrangeData(props.enemies, props.groups, props.images, props.strings);
    this.initSequenceMap();
    this.state = initialState;
  }

  componentDidMount() {
    // attack tests
    attackTests.forEach(([name, args, expected]) => {
      let [mode, id, inferno, turn, isWeakened, isDoubleAttack] = args;
      let enemy = this.getEnemy(id);
      if (enemy.name != name) {
        console.log(`Test params invalid. Enemy with ID=${id} is not "${name}"`);
      }
      let actual = computeAttack(mode, enemy, inferno, turn, isWeakened, isDoubleAttack);
      if (actual != expected) {
        console.log('Failed attack test', JSON.stringify({ expected, actual, mode, name: enemy.name, inferno, turn, isWeakened, isDoubleAttack }));
      }
    });
    // other tests
    [
      ['HP', hpTests, computeHp],
      ['shield', shieldTests, computeShield],
      ['heal', healTests, computeHeal]
    ].forEach(([type, tests, compute]) => {
      tests.forEach(([mode, name, inferno, expected]) => {
        const enemy = this.enemiesByName.get(name);
        const actual = compute(mode, enemy, inferno);
        if (actual != expected)
          console.log(`Failed ${type} test`, JSON.stringify({ name, inferno, expected, actual }));
      });
    });
  }

  arrangeData(enemies, groups, images, strings) {
    let groupsByWorld = _.groupBy(groups, (group) => group.world);
    this.worldIds = Array
      .from(new Set(groups.map((g) => g.world)))
      .sort((a, b) => preferredWorldOrder.indexOf(a) - preferredWorldOrder.indexOf(b));
    this.worldMap = new Map(this.worldIds.map((id) => [id, groupsByWorld[id].sort(this.orderByType)]));
    this.groupMap = new Map(groups.map((g) => [Number(g.id), g]));
    this.enemyMap = new Map(enemies.sort((a, b) => a.id - b.id).map((e) => [Number(e.id), e]));
    this.enemiesByName = new Map(enemies.map(e => [e.name, e]));
    this.images = images;
    this.strings = {};
    strings.forEach(s => this.strings[s._name] = s.__text);
  }

  // this is the list of world IDs found in enemy groups
  getWorldIds(mode) {
    const excludeSet = new Set(["tower_entrance", "tower", "random", "tournamentfinal"]);
    switch (mode) {
      case MODE_CLASSIC:
        return this.worldIds.filter(id => id != 'treasure' && !excludeSet.has(id));
      case MODE_HELL:
        return this.worldIds.filter(id => !excludeSet.has(id));
      case MODE_VOID:
        return voidWorlds;
      case MODE_TOWER:
        return towerWorlds;
      case MODE_TOURNAMENT:
        return tournamentWorlds;
    }
  }

  getGroup(id) {
    return this.groupMap.get(Number(id));
  }

  getEnemy(id) {
    return this.enemyMap.get(Number(id));
  }

  orderByType(group1, group2) {
    let types = ["normal", "elite", "boss", "special"];
    return types.indexOf(group1.type) - types.indexOf(group2.type);
  }

  getGroupIds(mode, worldId) {
    const ids = this.worldMap.get(worldId).map(g => g.id);
    if (mode == MODE_CLASSIC)
      return ids.filter(id => id >= 0);
    return ids;
  }

  getGroupEnemies(groupId) {
    let group = this.getGroup(groupId);
    let ids = [group.idLeft, group.idCenter, group.idRight].filter(id => id != "null");
    this.removeAdjacentDuplicates(ids);
    ids = [].concat(...ids.map(id => this.expandEnemy(id)));
    this.removeAdjacentDuplicates(ids);
    return ids;
  }

  removeAdjacentDuplicates(array) {
    for (let i = array.length - 1; i > 0; i--) {
      if (array[i] == array[i - 1]) {
        array.splice(i, 1);
      }
    }
  }

  expandEnemy(id, excludeIdSet) {
    id = Number(id);
    excludeIdSet = excludeIdSet || new Set();
    console.log('has', excludeIdSet);
    const enemy = this.getEnemy(id);
    if (!enemy || excludeIdSet.has(id)) {
      return [];
    }

    excludeIdSet.add(id);

    const result = [enemy];

    // if the enemy evolves, add the expansion of the evolved form
    if (["evolve_death", "help", "egg", "evil_fusion", "fusion", "bone_fusion", "dna_mutation", "snow_fusion"].includes(enemy.innate)) {
      // snow_fusion enemies have call set to the evolved enemy id
      if (!enemy.call || enemy.call == id + 1)
        result.push(...this.expandEnemy(id + 1, excludeIdSet));
    }

    // If the enemy calls others or changes into others, add the expansion of the others.
    // Certain innate abilities seem to use the 'call' property for a different purpose.
    else if (!this.isCallFieldUsedForAttackCount(enemy)) {
      const callIds = enemy.call.split('|').filter(id => id);
      const otherEnemies = [].concat(
        ...callIds.filter(o => o != id).map(id => this.expandEnemy(id, excludeIdSet))
      );
      if (enemy.innate == "decomposable")
        result.push(...otherEnemies);
      else
        result.unshift(...otherEnemies);
    }

    return result.filter(e => e);
  }

  getGroupLabel(groupId) {
    let enemies = this.getGroupEnemies(groupId);
    let biggestEnemy = enemies.reverse().find(e => e.life == Math.max.apply(Math, enemies.map(e => Number(e.life))));
    let type = this.getGroup(groupId).type;
    type = type[0].toUpperCase() + type.substr(1);
    return `${type}: ${biggestEnemy.name.split(' (')[0]}`;
  }

  isCallFieldUsedForAttackCount(enemy) {
    return ['multiple_hit', 'double_hit', 'triforce'].includes(enemy.innate);
  }

  initSequenceMap() {
    this.sequenceMap = {
      p: (e) => `Wait`,
      a: (base, turn) => {
        const { inferno, weakened, mode } = this.state;
        let attack = computeAttack(mode, base, inferno, turn, weakened, false);
        // append the "x2" or "x3" for enemies with multiple hit
        if (this.isCallFieldUsedForAttackCount(base))
          attack += 'x' + base.call;
        return `Attack (${attack})`;
      },
      da: (base, turn) => `Double Attack (${computeAttack(this.state.mode, base, this.state.inferno, turn, this.state.weakened, true)})`,
      s: (base) => `Shield (${computeShield(this.state.mode, base, this.state.inferno)})`,
      sa: (base) => `Shield All (${computeShield(this.state.mode, base, this.state.inferno)})`,
      h: (base) => `Heal (${computeHeal(this.state.mode, base, this.state.inferno)})`,
      ha: (base) => `Heal All (${computeHeal(this.state.mode, base, this.state.inferno)})`,
      wa: (e) => `Weakness (${e.weakness})`,
      ws: (e) => `Frail (${e.frail})`,
      wd: (e) => `Wound (${e.wound})`,
      cc: (e) => `Curse (${e.curse})`,
      bd: (e) => `Blind (${e.blind})`,
      bk: (e) => `Block (${e.block})`,
      sl: (e) => `Silence (${e.silence})`,
      e: (e) => {
        let ids = e.call.split("|");
        let names = ids.map((id) => this.getEnemy(id).name);
        return `Evoke (${names.join(" / ")})`;
      },
    };
  }

  getEnemyStats(mode, enemy) {
    let stats = `${computeHp(mode, enemy, this.state.inferno)} HP`;
    if (!isNaN(Number(enemy.attack))) {
      //stats += `, ${computeAttack(mode, enemy, this.state.inferno, 0, false, false)} Attack`;
    }
    if (enemy.innate) {
      stats += `, ${this.getString('innate', enemy.innate).split(':')[0]}`;
    }
    return stats;
  }

  // returns an array of 10 strings
  getSequenceText(enemy) {
    let sequences = enemy.sequences;
    if (enemy.innate == "fissure" || this.state.taunted) {
      sequences = "a|a|a|a|a|a|a|a|a|a";
    }
    let result = sequences.split("|")
      .map((code, index) => this.sequenceMap[code]?.(enemy, index + 1) ?? ERROR);
    if (enemy.innate == "fissure") {
      result = result.map(t => "Wait / " + t);
    }
    return result;
  }

  getEnemyImageUrl(enemy) {
    const base64 =
      this.images[`${enemy.image}.PNG`] ||
      this.images[`${enemy.image}.png`] ||
      this.images[`${enemy.image}.webp`];
    return `data:image/png;base64,${base64}`;
  }

  getString(prefix, id) {
    let string = this.strings[{
      "secret_mushroom": "world_mushroomvillage",
      "secret_goblin": "world_goblincamp",
      "secret_ice": "world_mountainpass",
      "secret_mine": "world_gemmine",
      "secret_lava": "world_volcano",
      "void1": "world_void",
      "void2": "world_void",
      "void3": "world_void",
      "void4": "world_void",
    }[id]];

    if (!string) {
      let stringPrefix = '';
      let lookupId = id;
      if (prefix == 'world' && id.startsWith('secret_')) {
        lookupId = id.split('_')[1];
      }
      string = this.strings[prefix + '_' + lookupId] || id;
    }

    if (id.startsWith('secret_'))
      return "Secret: " + string;

    const worldNumber = numberedWorlds.findIndex(list => list.includes(id)) + 1;
    if (worldNumber > 0) {
      if (id.startsWith('void'))
        string += " " + { "void1": "I", "void2": "II", "void3": "III", "void4": "IV" }[id];
      switch (this.state.mode) {
        case MODE_VOID:
          return string;
        case MODE_TOWER:
          return `Tower: ${string}`;
        default:
          return `World ${worldNumber}: ` + string;
      }
    }

    if (string.startsWith('"') && string.endsWith('"'))
      return string.slice(1, -1);
    return string;
  }

  formatInnate(string, index) {
    const [name, description] = string.replace(/<.*?>/g, '').replace('%1$s', 'X').split(':');
    return (<p key={index}><br /><b>{name}</b>: {description}</p>);
  }

  render() {
    let enemies = this.getGroupEnemies(this.state.groupId);
    let sequenceTable = enemies.map(this.getSequenceText, this);
    let groupIds = this.getGroupIds(this.state.mode, this.state.worldId);
    let innateAbilities = Array.from(new Set(enemies.map(e => e.innate)))
      .map(innate => this.getString('innate', innate)).filter(i => i && i.indexOf(':') > 0);
    return (
      <div>
        <h2>{title}</h2>
        <div className="row wrap">
          <select name="mode" value={this.state.mode} onChange={this.onChange}>
            {ALL_MODES.map((mode) => (<option key={mode} value={mode}>{mode}</option>))}
          </select>
          <select name="worldId" value={this.state.worldId} onChange={this.onChange}>
            {this.getWorldIds(this.state.mode).map((world) => (
              <option key={world} value={world}>
                {this.getString('world', world)}
              </option>
            ))}
          </select>
          <select name="groupId" selected={this.state.groupId} onChange={this.onChange} disabled={groupIds.length < 2}>
            {groupIds.map((id) => (
              <option key={id} name={id} value={id}>
                {this.getGroupLabel(id)}
              </option>
            ))}
          </select>
          <label>
            <input name="inferno" type="number" min="0" value={this.state.inferno} onChange={this.onChange} onClick={this.onClick} />
            <span>{this.state.mode == MODE_TOWER ? 'Difficulty' : 'Inferno'}</span>
          </label>
        </div>
        <br />
        <div className="row">
          <label>
            <div className="row">
              <input name="weakened" type="checkbox" checked={this.state.weakened} onChange={this.onChange} />
              <span>Weakened</span>
            </div>
          </label>
          <label>
            <div className="row">
              <input name="taunted" type="checkbox" checked={this.state.taunted} onChange={this.onChange} />
              <span>Taunted</span>
            </div>
          </label>
        </div>
        <div className="table row">
          <div className="col">
            <div><span>&nbsp;</span></div>
            <div className="image"><span>&nbsp;</span></div>
            <div><span>&nbsp;</span></div>
            {sequenceTable[0].map((step, i) => (
              <div key={i}><span>Turn {i + 1}</span></div>
            ))}
          </div>
          {sequenceTable.map((sequence, i) => (
            <div key={i} className="col">
              <div className="header"><span>{enemies[i].name}</span></div>
              <div className="image"><img src={this.getEnemyImageUrl(enemies[i])} /></div>
              <div><span>{this.getEnemyStats(this.state.mode, enemies[i])}</span></div>
              {sequence.map((stepText, i) => (
                <div key={i}><span>{stepText}</span></div>
              ))}
            </div>
          ))}
        </div>
        {innateAbilities.map((innate, index) => this.formatInnate(innate, index))}
      </div>
    );
  }

  onChange(event) {
    let { type, name, value, checked } = event.target;
    const newState = { ...this.state, [name]: type == "checkbox" ? checked : value };
    if (name == "inferno") {
      value = Number(value);
    }
    else if (name == "mode") {
      if (!this.getWorldIds(newState.mode).includes(this.state.worldId)) {
        newState.worldId = this.getWorldIds(newState.mode)[0];
        newState.groupId = this.getGroupIds(newState.mode, newState.worldId)[0];
      }
      if (!this.getGroupIds(newState.mode, newState.worldId).includes(newState.groupId)) {
        newState.groupId = this.getGroupIds(newState.mode, newState.worldId)[0];
      }
    }
    else if (name == "worldId") {
      newState.groupId = this.getGroupIds(newState.mode, newState.worldId)[0];
    }
    this.setState(newState);
  }

  onClick = (event) => {
    if (event.target.name == 'inferno') {
      event.target.select();
    }
  }
}

// for images, use https://observablehq.com/@adufilie/zip-file-to-json

Promise.all([
  parseFile('enemy_card_list.xml'),
  parseFile('enemy_group_list.xml'),
  parseFile('enemy_images.json'),
  parseFile('strings.xml')
]).then(([enemy_card_list, enemy_group_list, enemy_images, strings]) => {
  // remove top two levels of xml-to-json data
  enemy_card_list = enemy_card_list.cards.card;
  enemy_group_list = enemy_group_list.groups.group;
  strings = strings.resources.string;

  // add group for treasure mimic (hack: put in "friend" world)
  enemy_group_list.push({ "id": "-1", "type": "normal", "idLeft": "null", "idCenter": "0", "idRight": "null", "world": "friend" });

  // add hidden world names
  strings.unshift({ _name: 'world_friend', __text: 'World: N/A' });
  strings.unshift({ _name: 'world_secret', __text: 'Secret: Portal of Secrets' });
  strings.unshift({ _name: 'world_halloween', __text: 'Secret: Halloween' });
  strings.unshift({ _name: 'world_tower_entrance', __text: 'Tower Entrance' });
  strings.unshift({ _name: 'world_random', __text: 'Tower Random' });

  ReactDOM.createRoot(document.getElementById('app')).render(
    <App
      enemies={enemy_card_list}
      groups={enemy_group_list}
      images={enemy_images}
      strings={strings}
    />
  );
});
