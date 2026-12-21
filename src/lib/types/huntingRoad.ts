/* 狩煉道データ（rengoku_data.bin）
====================================================*/
export interface HuntingRoadFloor {
    spawnTable: number;
    clearBonus: number; // 階を終えた時に足すポイント（画面には出さず、読んだ値をそのまま書き戻す）
    partMultiplier: number;
    killMultiplier: number;
}

export interface HuntingRoadSpawn {
    monster1: number;
    status1: number;
    monster2: number;
    status2: number;
    difficulty: number;
    smallMonsters: number; // 一緒に出る小型モンスター（クエストファイルの中の番号）
    weight: number;
    alwaysFirst: boolean;
    bonusStage: boolean;
    releaseCheck: boolean;
}

export interface HuntingRoadStage {
    loopStart: number; // 最後の階を終えた後に戻る階（1から）
    floors: HuntingRoadFloor[];
    spawnTables: HuntingRoadSpawn[][];
}

export interface HuntingRoadPoint {
    monster: number;
    zenith: boolean;
    points: number[]; // 通常個体、辿異★1〜★4
}

export interface HuntingRoadMode {
    header: number[]; // 意味の分かっていない4つの値（読んだまま書き戻す）
    multi: HuntingRoadStage;
    solo: HuntingRoadStage;
    points: HuntingRoadPoint[];
}

export interface HuntingRoadData {
    start: number; // 順番の始まり（UNIX時刻の秒）
    period: number; // 1つのモードを続ける秒数
    rotation: number[]; // モードの番号の並び
    modes: HuntingRoadMode[]; // HuntingRoadModeNamesの順
}

/* コンポーネント Props
====================================================*/
export interface HuntingRoadRotationProps {
    road: HuntingRoadData;
}

export interface HuntingRoadStageProps {
    stage: HuntingRoadStage;
}

export interface HuntingRoadPointsProps {
    mode: HuntingRoadMode;
    hasSolo: boolean; // ソロでも使われるモードかどうか
}

export interface HuntingRoadMonsterProps {
    id: number;
    label: string;
}

/* 選択肢
====================================================*/
export const HuntingRoadModeNames = ['Normal', 'Advanced', 'Extreme'];

// 23527（マルチ）と23628（ソロ）のクエストファイルに入っている組
export const HuntingRoadSmallMonsters = new Map([
    [0xffffffff, 'None'],
    [1, 'Blango x3'],
    [0, 'Shakalaka x9'],
    [2, 'King Shakalaka'],
]);

export const HuntingRoadStatuses = new Map([
    [0, '0: None'],
    [10, '10: Regular'],
    [11, '11: GHC'],
    [15, '15: Musou'],
    [16, '16: Zenith'],
]);

export const HuntingRoadDifficulties = new Map([
    [0, '0'],
    [53, '53: G Rank'],
    [54, '54: Musou 1'],
    [55, '55: Musou 2'],
    [62, '62'],
    [64, '64: Zenith ★1'],
    [65, '65: Zenith ★2'],
    [66, '66: Zenith ★3'],
    [67, '67: Zenith ★4'],
    [77, '77: Road Multi'],
    [78, '78: Road Solo'],
]);

export const HuntingRoadMonsters = new Map([
    [0, 'None'],
    [1, 'Rathian'],
    [2, 'Fatalis'],
    [3, 'Kelbi'],
    [4, 'Mosswine'],
    [5, 'Bullfango'],
    [6, 'Yian Kut-Ku'],
    [7, 'Lao-Shan Lung'],
    [8, 'Cephadrome'],
    [9, 'Felyne'],
    [10, 'Veggie Elder'],
    [11, 'Rathalos'],
    [12, 'Aptonoth'],
    [13, 'Genprey'],
    [14, 'Diablos'],
    [15, 'Khezu'],
    [16, 'Velociprey'],
    [17, 'Gravios'],
    [19, 'Vespoid'],
    [20, 'Gypceros'],
    [21, 'Plesioth'],
    [22, 'Basarios'],
    [23, 'Melynx'],
    [24, 'Hornetaur'],
    [25, 'Apceros'],
    [26, 'Monoblos'],
    [27, 'Velocidrome'],
    [28, 'Gendrome'],
    [30, 'Ioprey'],
    [31, 'Iodrome'],
    [33, 'Kirin'],
    [34, 'Cephalos'],
    [35, 'Giaprey'],
    [36, 'Crimson Fatalis'],
    [37, 'Pink Rathian'],
    [38, 'Blue Yian Kut-Ku'],
    [39, 'Purple Gypceros'],
    [40, 'Yian Garuga'],
    [41, 'Silver Rathalos'],
    [42, 'Gold Rathian'],
    [43, 'Black Diablos'],
    [44, 'White Monoblos'],
    [45, 'Red Khezu'],
    [46, 'Green Plesioth'],
    [47, 'Black Gravios'],
    [48, 'Daimyo Hermitaur'],
    [49, 'Azure Rathalos'],
    [50, 'Ashen Lao-Shan Lung'],
    [51, 'Blangonga'],
    [52, 'Congalala'],
    [53, 'Rajang'],
    [54, 'Kushala Daora'],
    [55, 'Shen Gaoren'],
    [56, 'Great Thunderbug'],
    [57, 'Shakalaka'],
    [58, 'Yama Tsukami'],
    [59, 'Chameleos'],
    [60, 'Rusted Kushala Daora'],
    [61, 'Blango'],
    [62, 'Conga'],
    [63, 'Remobra'],
    [64, 'Lunastra'],
    [65, 'Teostra'],
    [66, 'Hermitaur'],
    [67, 'Shogun Ceanataur'],
    [68, 'Bulldrome'],
    [69, 'Anteka'],
    [70, 'Popo'],
    [71, 'White Fatalis'],
    [72, 'Yama Tsukami (2)'],
    [73, 'Ceanataur'],
    [74, 'Hypnocatrice'],
    [75, 'Lavasioth'],
    [76, 'Tigrex'],
    [77, 'Akantor'],
    [78, 'Breeding Hypnoc'],
    [79, 'Crimson Lavasioth'],
    [80, 'Espinas'],
    [81, 'Flaming Espinas'],
    [82, 'Pale Hypnocatrice'],
    [83, 'Akura Vashimu'],
    [84, 'Akura Jebia'],
    [85, 'Bercuros'],
    [89, 'Pariapria'],
    [90, 'White Espinas'],
    [91, 'Kamu Orgaron'],
    [92, 'Nono Orgaron'],
    [93, 'Laviente'],
    [94, 'Duragaua'],
    [95, 'Doragyros'],
    [96, 'Grenzebul'],
    [97, 'Bulluk'],
    [98, 'Alpelo'],
    [99, 'Rukodiora'],
    [100, 'UNKNOWN'],
    [101, 'Gogomoa'],
    [102, 'Kokomoa'],
    [103, 'Taikun Zamza'],
    [104, 'Abiorg'],
    [105, 'Kuarceps'],
    [106, 'Odivatoras'],
    [107, 'Vorsphyroa'],
    [108, 'Levidiora'],
    [109, 'Anorpatis'],
    [110, 'Hyujiki'],
    [111, 'Midogaron'],
    [112, 'Giaorg'],
    [113, 'Mi Ru'],
    [114, 'Falnocatrice'],
    [115, 'Pokaradon'],
    [116, 'Shantien'],
    [117, 'Pokara'],
    [119, 'Aurisioth'],
    [120, 'Argasioth'],
    [121, 'Barlagual'],
    [122, 'Zerulos'],
    [123, 'Gougarf'],
    [124, 'Uruki'],
    [125, 'Forokrul'],
    [126, 'Melaginas'],
    [127, 'Diorex'],
    [128, 'Garuba Daora'],
    [129, 'Inagami'],
    [130, 'Varsablos'],
    [131, 'Pobolbarum'],
    [132, 'Dolemdira (1st District)'],
    [139, 'Greadios'],
    [140, 'Harudmerug'],
    [141, 'Toridcless'],
    [142, 'Gasurabazra'],
    [143, 'Kusubami'],
    [144, 'Yama Kurai'],
    [145, 'Dolemdira (2nd District)'],
    [146, 'Zinogre'],
    [147, 'Deviljho'],
    [148, 'Brachydios'],
    [149, 'Berserk Laviente'],
    [150, 'Toastra'],
    [151, 'Barioth'],
    [152, 'Uragaan'],
    [153, 'Stygian Zinogre'],
    [154, 'Guanzorm'],
    [155, 'Starving Deviljho'],
    [157, 'Equibra'],
    [158, 'Voljang'],
    [159, 'Nargacuga'],
    [160, "Keo'arbor"],
    [161, 'Zenaseris'],
    [162, 'Gore Magala'],
    [163, 'Blinking Nargacuga'],
    [164, 'Shagaru Magala'],
    [165, 'Amatsu'],
    [166, 'Elzelion'],
    [167, 'Arrogant Dolemdira'],
    [169, 'Seregios'],
    [170, 'Bogabadrum'],
    [172, 'Bombardier Bogabadrum'],
    [174, 'Sparkling Zerulos'],
]);
