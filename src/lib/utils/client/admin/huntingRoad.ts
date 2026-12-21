import {
    HuntingRoadModeNames,
    HuntingRoadMonsters,
    type HuntingRoadData,
    type HuntingRoadFloor,
    type HuntingRoadMode,
    type HuntingRoadPoint,
    type HuntingRoadSpawn,
    type HuntingRoadStage,
} from '$types';

/**
 * 狩煉道データの作り（数値は全てリトルエンディアン）
 *
 * ヘッダー: "rot" 0x1A、順番の始まり、1つのモードを続ける秒数、順番の長さ、順番の位置、モードの数、モードの表の位置
 * 順番: モードの番号を1byteずつ
 * モードの表: データの位置、データのサイズ、狩煉道ポイントの表の位置、狩煉道ポイントの表の行数
 * モードのデータ: "ref" 0x1A、不明な4つの値、マルチとソロの表（階数、出現の表の数を2回、階・出現の表・出現の表の行数の位置）
 */
const ROTATION_MAGIC = 0x1a746f72;
const MODE_MAGIC = 0x1a666572;
const ROTATION_HEADER_SIZE = 28;
const MODE_ENTRY_SIZE = 16;
const MODE_HEADER_SIZE = 68;
const STAGE_OFFSETS = [20, 44]; // モードのデータの中の、マルチとソロの表の位置
const STAGE_HEADER_SIZE = 24;
const FLOOR_SIZE = 24;
const SPAWN_SIZE = 32;
const POINT_SIZE = 12;
const FLAG_ALWAYS_FIRST = 2;
const FLAG_BONUS_STAGE = 4;
const FLAG_RELEASE_CHECK = 8;

export const MAX_SPAWN_ROWS = 100; // これを超えるとクライアントが強制終了する

/**
 * マルチかソロの片方の表を読む
 *
 * @param {DataView} view モードのデータ
 * @param {number} offset 表の位置
 * @returns {HuntingRoadStage} 読んだ表
 */
const parseStage = (view: DataView, offset: number): HuntingRoadStage => {
    const [floorCount, , tableCount, floorsOffset, tablesOffset, countsOffset] = [0, 4, 8, 12, 16, 20].map((i) => view.getUint32(offset + i, true));
    const loopFlags: number[] = [];

    const floors = Array.from({ length: floorCount }, (_, i): HuntingRoadFloor => {
        const row = floorsOffset + i * FLOOR_SIZE;
        loopFlags.push(view.getUint32(row + 20, true));

        return {
            spawnTable: view.getUint32(row + 4, true),
            clearBonus: view.getInt32(row + 8, true),
            partMultiplier: view.getFloat32(row + 12, true),
            killMultiplier: view.getFloat32(row + 16, true),
        };
    });

    const spawnTables = Array.from({ length: tableCount }, (_, i) => {
        const table = view.getUint32(tablesOffset + i * 4, true);

        return Array.from({ length: view.getUint32(countsOffset + i * 4, true) }, (_, j): HuntingRoadSpawn => {
            const [monster1, status1, monster2, status2, difficulty, smallMonsters, weight, flags] = [0, 4, 8, 12, 16, 20, 24, 28].map((k) => view.getUint32(table + j * SPAWN_SIZE + k, true));

            return {
                monster1,
                status1,
                monster2,
                status2,
                difficulty,
                smallMonsters,
                weight,
                alwaysFirst: !!(flags & FLAG_ALWAYS_FIRST),
                bonusStage: !!(flags & FLAG_BONUS_STAGE),
                releaseCheck: !!(flags & FLAG_RELEASE_CHECK),
            };
        });
    });

    return { loopStart: loopFlags.findIndex((flag) => flag) + 1, floors, spawnTables };
};

/**
 * 狩煉道データを編集用の形にする
 *
 * @param {Uint8Array} data 狩煉道データ
 * @returns {HuntingRoadData} 編集用のデータ
 */
export const parseHuntingRoad = (data: Uint8Array): HuntingRoadData => {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const [magic, start, period, rotationCount, rotationOffset, modeCount, modeOffset] = [0, 4, 8, 12, 16, 20, 24].map((i) => view.getUint32(i, true));

    if (magic !== ROTATION_MAGIC || modeCount !== HuntingRoadModeNames.length) {
        throw new Error('The Hunting Road data is broken.');
    }

    const modes = HuntingRoadModeNames.map((_, i): HuntingRoadMode => {
        const [offset, size, pointsOffset, pointsCount] = [0, 4, 8, 12].map((j) => view.getUint32(modeOffset + i * MODE_ENTRY_SIZE + j, true));
        const modeView = new DataView(data.buffer, data.byteOffset + offset, size);

        if (modeView.getUint32(0, true) !== MODE_MAGIC) {
            throw new Error('The Hunting Road data is broken.');
        }

        return {
            header: [4, 8, 12, 16].map((j) => modeView.getUint32(j, true)),
            multi: parseStage(modeView, STAGE_OFFSETS[0]),
            solo: parseStage(modeView, STAGE_OFFSETS[1]),
            points: Array.from({ length: pointsCount }, (_, j): HuntingRoadPoint => {
                const row = pointsOffset + j * POINT_SIZE;

                return {
                    monster: view.getUint8(row),
                    zenith: view.getUint8(row + 1) === 1,
                    points: [2, 4, 6, 8, 10].map((k) => view.getUint16(row + k, true)),
                };
            }),
        };
    });

    return { start, period, rotation: [...data.slice(rotationOffset, rotationOffset + rotationCount)], modes };
};

/**
 * 編集用のデータを狩煉道データに戻す
 *
 * @param {HuntingRoadData} road 編集用のデータ
 * @returns {Uint8Array} 狩煉道データ
 */
export const buildHuntingRoad = (road: HuntingRoadData): Uint8Array => {
    const align = (size: number): number => (size + 3) & ~3;
    const stageSize = ({ floors, spawnTables }: HuntingRoadStage): number => floors.length * FLOOR_SIZE + spawnTables.flat().length * SPAWN_SIZE + spawnTables.length * 8;
    const modeSize = ({ multi, solo }: HuntingRoadMode): number => MODE_HEADER_SIZE + stageSize(multi) + stageSize(solo);

    const modeOffset = ROTATION_HEADER_SIZE + align(road.rotation.length);
    const size = road.modes.reduce((sum, mode) => sum + modeSize(mode) + mode.points.length * POINT_SIZE, modeOffset + road.modes.length * MODE_ENTRY_SIZE);
    const data = new Uint8Array(size);
    const view = new DataView(data.buffer);
    const writeUint32s = (offset: number, values: number[]): void => values.forEach((value, i) => view.setUint32(offset + i * 4, value, true));

    writeUint32s(0, [ROTATION_MAGIC, road.start, road.period, road.rotation.length, ROTATION_HEADER_SIZE, road.modes.length, modeOffset]);
    data.set(road.rotation, ROTATION_HEADER_SIZE);

    let offset = modeOffset + road.modes.length * MODE_ENTRY_SIZE;
    road.modes.forEach((mode, i) => {
        const base = offset; // モードのデータの中の位置は、モードのデータの先頭から数える
        const pointsOffset = base + modeSize(mode);
        writeUint32s(modeOffset + i * MODE_ENTRY_SIZE, [base, modeSize(mode), pointsOffset, mode.points.length]);
        writeUint32s(base, [MODE_MAGIC, ...mode.header]);
        offset += MODE_HEADER_SIZE;

        [mode.multi, mode.solo].forEach(({ loopStart, floors, spawnTables }, j) => {
            const floorsOffset = offset;
            floors.forEach(({ spawnTable, clearBonus, partMultiplier, killMultiplier }, k) => {
                writeUint32s(offset, [k + 1, spawnTable, clearBonus]);
                view.setFloat32(offset + 12, partMultiplier, true);
                view.setFloat32(offset + 16, killMultiplier, true);
                view.setUint32(offset + 20, k + 1 >= loopStart ? 1 : 0, true);
                offset += FLOOR_SIZE;
            });

            const tableOffsets = spawnTables.map((spawns) => {
                const tableOffset = offset;
                spawns.forEach((spawn) => {
                    const flags = (spawn.alwaysFirst ? FLAG_ALWAYS_FIRST : 0) | (spawn.bonusStage ? FLAG_BONUS_STAGE : 0) | (spawn.releaseCheck ? FLAG_RELEASE_CHECK : 0);
                    writeUint32s(offset, [spawn.monster1, spawn.status1, spawn.monster2, spawn.status2, spawn.difficulty, spawn.smallMonsters, spawn.weight, flags]);
                    offset += SPAWN_SIZE;
                });

                return tableOffset - base;
            });

            writeUint32s(offset, tableOffsets);
            writeUint32s(
                offset + spawnTables.length * 4,
                spawnTables.map((spawns) => spawns.length),
            );
            writeUint32s(base + STAGE_OFFSETS[j], [floors.length, spawnTables.length, spawnTables.length, floorsOffset - base, offset - base, offset - base + spawnTables.length * 4]);
            offset += spawnTables.length * 8;
        });

        mode.points.forEach(({ monster, zenith, points }) => {
            view.setUint8(offset, monster);
            view.setUint8(offset + 1, zenith ? 1 : 0);
            points.forEach((point, k) => view.setUint16(offset + 2 + k * 2, point, true));
            offset += POINT_SIZE;
        });
    });

    return data;
};

/**
 * モンスターの表示名を返す
 *
 * @param {number} id モンスターID
 * @returns {string} 表示名
 */
export const huntingRoadMonsterName = (id: number): string => HuntingRoadMonsters.get(id) ?? `ID ${id}`;

/**
 * 階の候補（2体）を必ず選べる表かどうかを確かめる\
 * クライアントは、前の階と1つ目の候補に出たモンスターを外してから次の候補を選ぶため、残りがなくなると止まってしまう
 *
 * @param {HuntingRoadSpawn[]} spawns 出現の表
 * @param {HuntingRoadSpawn[]} previous 前の階で出る可能性のある行
 * @returns {boolean} 必ず選べる場合はtrue
 */
const canOfferSpawns = (spawns: HuntingRoadSpawn[], previous: HuntingRoadSpawn[]): boolean => {
    if (spawns.some(({ alwaysFirst }) => alwaysFirst)) {
        return true; // 1つ目が決まっている表は、残りがなくても1つだけで進む
    }

    const candidates = spawns.filter(({ weight, releaseCheck }) => weight > 0 && !releaseCheck); // 解禁前は出ない行を除く
    const isExcluded = (spawn: HuntingRoadSpawn, by: HuntingRoadSpawn): boolean => {
        const monsters = [by.monster1, by.monster2].filter((monster) => monster);

        return !!monsters.length && monsters.every((monster) => monster === spawn.monster1 || monster === spawn.monster2);
    };

    return [undefined, ...previous].every((last) => {
        const rest = last ? candidates.filter((spawn) => !isExcluded(spawn, last)) : candidates;

        return rest.length > 0 && rest.every((first) => rest.some((spawn) => spawn !== first && !isExcluded(spawn, first)));
    });
};

/**
 * クライアントで問題なく使えるデータかどうかを確かめる
 *
 * @param {HuntingRoadData} road 編集用のデータ
 * @returns {string[]} 問題の一覧（なければ空）
 */
export const validateHuntingRoad = (road: HuntingRoadData): string[] => {
    const errors: string[] = [];
    const isInt = (value: number, max: number, min: number = 0): boolean => Number.isInteger(value) && value >= min && value <= max; // 未入力はnull

    if (!isInt(road.start, 0xffffffff)) {
        errors.push('Rotation: The start date is invalid.');
    }
    if (!isInt(road.period, 0xffffffff, 1)) {
        errors.push('Rotation: The number of days per mode is invalid.');
    }
    if (!road.rotation.length) {
        errors.push('Rotation: At least one mode is required.');
    }

    road.modes.forEach((mode, i) => {
        [mode.multi, mode.solo].forEach(({ loopStart, floors, spawnTables }, j) => {
            const place = `${HuntingRoadModeNames[i]} (${j ? 'Solo' : 'Multiplayer'})`;

            if (!isInt(loopStart, floors.length - 1, 1)) {
                errors.push(`${place}: The loop start floor must be between 1 and ${floors.length - 1}.`);
            }

            floors.forEach(({ spawnTable, partMultiplier, killMultiplier }, k) => {
                if (!isInt(spawnTable, spawnTables.length - 1)) {
                    errors.push(`${place}, Floor ${k + 1}: The spawn table doesn't exist.`);
                }
                if (![partMultiplier, killMultiplier].every((multiplier) => Number.isFinite(multiplier) && multiplier >= 0)) {
                    errors.push(`${place}, Floor ${k + 1}: The multipliers must be 0 or more.`);
                }
            });

            const usedSpawns = floors.flatMap(({ spawnTable }) => spawnTables[spawnTable] ?? []);
            const previous = [...new Map(usedSpawns.map((spawn) => [`${spawn.monster1},${spawn.monster2}`, spawn])).values()]; // 同じ組み合わせは1つにまとめる

            spawnTables.forEach((spawns, k) => {
                const table = `${place}, Spawn Table ${k}`;

                if (spawns.length > MAX_SPAWN_ROWS) {
                    errors.push(`${table}: Up to ${MAX_SPAWN_ROWS} rows are allowed.`);
                }
                if (!spawns.every(({ weight }) => isInt(weight, 0xffff))) {
                    errors.push(`${table}: The weights must be integers between 0 and 65535.`);
                } else if (floors.some(({ spawnTable }) => spawnTable === k) && !canOfferSpawns(spawns, previous)) {
                    errors.push(`${table}: More monsters are required. The game excludes the monsters of the previous floor and of the first choice, so at least one more must remain.`);
                }
            });
        });

        mode.points.forEach(({ monster, points }, j) => {
            const name = `${HuntingRoadModeNames[i]} RdP, ${huntingRoadMonsterName(monster)}`;

            if (!monster) {
                errors.push(`${HuntingRoadModeNames[i]} RdP, Row ${j + 1}: Select a monster.`);
            } else if (mode.points.findIndex((row) => row.monster === monster) !== j) {
                errors.push(`${name}: The monster is listed twice.`);
            }
            if (!points.every((point) => isInt(point, 0xffff))) {
                errors.push(`${name}: The points must be integers between 0 and 65535.`);
            }
        });
    });

    return errors;
};
