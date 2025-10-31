import { groupBy, parseFile } from "./util";

const title = "Eyes for the Blind (for Rogue Adventure v3.1.1)";

Array.prototype.contains = function contains(item) { return this.indexOf(item) >= 0; };

//const initialState = {worldId: "forest", groupId: 0, inferno: 0, weakened: false, hell: false};
const initialState = { worldId: "treasure", groupId: -1, inferno: 0, weakened: false, hell: false };
const numberedWorlds = [
    ["forest", "swamp"],
    ["water", "desert", "void1"],
    ["lostworld", "volcano", "void2"],
    ["reignofdead", "landofdragons", "void3"],
    ["lostcathedral", "infestedlair"],
];
const preferredWorldOrder = [
    "treasure",
    "friend",
    ...[].concat(...numberedWorlds),
    "secret_mushroom",
    "secret_goblin",
    "secret_temple",
    "secret_pyramid",
    "secret_cave",
    "secret_lava",
    "secret_mausoleum",
    "secret_nest",
    "secret_mine",
    "secret",
];

// [name, [id, inferno, turn, isWeakened, isHell, isDoubleAttack], expectedAttack]
let attackTests = [
    ["Skeleton King", [88, 72, 9, false, true, false], 59],
    //	["Forest Goblin", [165, 68, 2, false, false], 4],
    //	["Forest Goblin", [165, 68, 2, true, false], 3],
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
    ["Queen", 69, 1580],
    ["Bishop", 69, 790],
    ["Saurus King (1st Form)", 68, 819],
];
// [name, inferno, shield]
const shieldTests = [
    ["Skeleton Elite", 72, 47],
    //	["Void Guard", 68, 30],
    //	["Undead Champion", 68, 42],
];
// [name, inferno, heal]
const healTests = [
    ["Skeleton Mage", 72, 49],
];
function isWorld1(enemy) {
    return ['forest', 'swamp', 'secret_goblin', 'secret_mushroom'].contains(enemy.world);
}
function capInferno(inferno, max = 10) {
    return Math.min(Number(inferno), max);
}

function computeAttack(enemy, inferno, turn, isWeakened, isHell, isDoubleAttack) {
    let a = Number(enemy.attack);

    if (isWorld1(enemy))
        a += Math.floor(0.2 * capInferno(inferno));
    else
        a += Math.floor(0.5 * Number(inferno));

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
        if (enemy.innate == "third_ring" && turn >= 2) {
            a *= 3;
        }
        if (isHell) {
            a += Math.floor(turn / 5);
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

    if (isWeakened && !["repulsive_toxin", "dispel_magic", "weak_immunity"].contains(enemy.innate)) {
        a -= Math.round(a * 0.3);
    }

    return a;
}
function computeHp(enemy, inferno) {
    let hp = Number(enemy.life);
    if (!["damage_block", "absorbe", "help"].contains(enemy.innate)) {
        if (enemy.innate == 'lava_eater')
            inferno = capInferno(inferno, 5);

        if (isWorld1(enemy)) {
            hp = Math.floor(hp * (1 + 0.05 * capInferno(inferno)));
        }
        else {
            hp = Math.floor(hp * (1 + 0.1 * Number(inferno)));
        }
    }
    return hp;
}
function computeShield(enemy, inferno) {
    if (isWorld1(enemy))
        return Math.floor(Number(enemy.armor) + capInferno(inferno) / 3);
    else
        return Math.floor(Number(enemy.armor) + Number(inferno) / 2);
}
function computeHeal(enemy, inferno) {
    if (isWorld1(enemy))
        return Math.floor(Number(enemy.heal) + capInferno(inferno) / 3);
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
            let [id, inferno, turn, isWeakened, isHell, isDoubleAttack] = args;
            let enemy = this.getEnemy(id);
            if (enemy.name != name) {
                console.log(`Test params invalid. Enemy with ID=${id} is not "${name}"`);
            }
            let actual = computeAttack(enemy, inferno, turn, isWeakened, isHell, isDoubleAttack);
            if (actual != expected) {
                console.log('Failed attack test', JSON.stringify({ expected, actual, name: enemy.name, inferno, turn, isWeakened, isHell, isDoubleAttack }));
            }
        });
        // other tests
        [
            ['HP', hpTests, computeHp],
            ['shield', shieldTests, computeShield],
            ['heal', healTests, computeHeal]
        ].forEach(([type, tests, compute]) => {
            tests.forEach(([name, inferno, expected]) => {
                const enemy = this.enemiesByName.get(name);
                const actual = compute(enemy, inferno);
                if (actual != expected)
                    console.log(`Failed ${type} test`, JSON.stringify({ name, inferno, expected, actual }));
            });
        });
    }

    arrangeData(enemies: any[], groups: any[], images: any[], strings: any[]) {
        let groupsByWorld = groupBy(groups, (group) => group.world);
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

    getGroupIds(worldId) {
        return this.worldMap.get(worldId).map(g => g.id);
    }

    getGroupEnemies(groupId) {
        let group = this.getGroup(groupId);
        let ids = [group.idLeft, group.idCenter, group.idRight].filter(id => id != "null");
        this.removeAdjacentDuplicates(ids);
        ids = [].concat(...ids.map(this.expandEnemy, this));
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

    expandEnemy(id) {
        id = Number(id);
        const enemy = this.getEnemy(id);
        if (!enemy) {
            return [];
        }

        const result = [enemy];

        // if the enemy evolves, add the expansion of the evolved form
        if (["evolve_death", "help", "egg", "evil_fusion", "fusion", "bone_fusion", "dna_mutation"].contains(enemy.innate)) {
            result.push(...this.expandEnemy(id + 1));
        }

        // If the enemy calls others or changes into others, add the expansion of the others.
        // Certain innate abilities seem to use the 'call' property for a different purpose.
        if (enemy.innate != 'multiple_hit' && enemy.innate != 'hidden_weapon') {
            const callIds = enemy.call.split('|').filter(id => id);
            const otherEnemies = [].concat(...callIds.map(this.expandEnemy, this));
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

    initSequenceMap() {
        this.sequenceMap = {
            p: (e) => `Wait`,
            a: (base, turn) => {
                const { inferno, weakened, hell } = this.state;
                let attack = computeAttack(base, inferno, turn, weakened, hell, false);
                // append the "x2" or "x3" for enemies with multiple hit
                if (base.innate == 'multiple_hit')
                    attack += 'x' + base.call;
                return `Attack (${attack})`;
            },
            da: (base, turn) => `Double Attack (${computeAttack(base, this.state.inferno, turn, this.state.weakened, this.state.hell, true)})`,
            s: (base) => `Shield (${computeShield(base, this.state.inferno)})`,
            sa: (base) => `Shield All (${computeShield(base, this.state.inferno)})`,
            h: (base) => `Heal (${computeHeal(base, this.state.inferno)})`,
            ha: (base) => `Heal All (${computeHeal(base, this.state.inferno)})`,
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

    getEnemyStats(enemy) {
        let stats = `${computeHp(enemy, this.state.inferno)} HP`;
        if (!isNaN(Number(enemy.attack))) {
            //stats += `, ${computeAttack(enemy, this.state.inferno, 0, false, false)} Attack`;
        }
        if (enemy.innate) {
            stats += `, ${this.getString('innate', enemy.innate).split(':')[0]}`;
        }
        return stats;
    }

    // returns an array of 10 strings
    getSequenceText(enemy) {
        let sequences = enemy.sequences;
        if (enemy.innate == "fissure") {
            sequences = "a|a|a|a|a|a|a|a|a|a";
        }
        let result = sequences.split("|")
            .map((code, index) => (this.sequenceMap[code] || ((e) => ">ERROR<"))(enemy, index + 1));
        if (enemy.innate == "fissure") {
            result = result.map(t => "Wait / " + t);
        }
        return result;
    }

    getEnemyImageUrl(enemy) {
        const base64 = this.images[`${enemy.image}.PNG`] || this.images[`${enemy.image}.png`];
        return `data:image/png;base64,${base64}`;
    }

    getString(prefix, id) {
        let string = this.strings[{
            "secret_mushroom": "world_mushroomvillage",
            "secret_goblin": "world_goblincamp",
            "secret_mine": "world_gemmine",
            "secret_lava": "world_volcano",
            "void1": "world_void",
            "void2": "world_void",
            "void3": "world_void",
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

        const worldNumber = numberedWorlds.findIndex(list => list.contains(id)) + 1;
        if (worldNumber > 0) {
            if (id.startsWith('void'))
                string += " " + id.split('void')[1];
            return `World ${worldNumber}: ` + string;
        }

        if (string.startsWith('"') && string.endsWith('"'))
            return string.slice(1, -1);
        return string;
    }

    formatInnate(string, index) {
        const [name, description] = string.replace(/<.*?>/g, '').split(':');
        return (<p key={index}><br /><b>{name}</b>: {description}</p>);
    }

    render() {
        let enemies = this.getGroupEnemies(this.state.groupId);
        let sequenceTable = enemies.map(this.getSequenceText, this);
        let groupIds = this.getGroupIds(this.state.worldId);
        let innateAbilities = Array.from(new Set(enemies.map(e => e.innate)))
            .map(innate => this.getString('innate', innate)).filter(i => i && i.indexOf(':') > 0);
        return (
            <div>
                <h2>{title}</h2>
                <div className="row wrap">
                    <select name="worldId" selected={this.state.worldId} onChange={this.onChange}>
                        {this.worldIds.map((world) => (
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
                        <input name="inferno" type="number" min="0" value={this.state.inferno} onChange={this.onChange} />
                        <span>Inferno</span>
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
                            <input name="hell" type="checkbox" checked={this.state.hell} onChange={this.onChange} />
                            <span>Hell</span>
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
                            <div><span>{this.getEnemyStats(enemies[i])}</span></div>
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

    toNumberIfPossible(value) {
        return isNaN(Number(value)) ? value : Number(value);
    }

    onChange(event) {
        let { type, name, value, checked } = event.target;
        value = this.toNumberIfPossible(value);
        this.setState({ [name]: type == "checkbox" ? checked : value });
        if (name == "worldId") {
            this.setState({ groupId: this.getGroupIds(value)[0] });
        }
    }
}

// for images, use https://observablehq.com/@scax/zip-file-to-json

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

    // add group for treasure mimic
    enemy_group_list.push({ "id": "-1", "type": "normal", "idLeft": "null", "idCenter": "0", "idRight": "null", "world": "treasure" });
    // remove duplicate goblin assassin and mushroom fighter
    enemy_group_list = enemy_group_list.filter(g => ![96, 117].find(id => id == g.id));
    // removal of unused groups
    enemy_group_list = enemy_group_list.filter(
        g => g.world.indexOf("undeadvalley") < 0
            && g.world != "****"
            && g.world != "TODO"
            && g.world != "secret_undead"
    );

    // add hidden world names
    strings.unshift({ _name: 'world_friend', __text: 'Friend' });
    strings.unshift({ _name: 'world_secret', __text: 'Portal of Secrets' });
    strings.unshift({ _name: 'world_treasure', __text: 'Treasure' });

    ReactDOM.createRoot(document.getElementById('app')).render(
        <App
            enemies={enemy_card_list}
            groups={enemy_group_list}
            images={enemy_images}
            strings={strings}
        />
    );
});
