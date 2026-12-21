import { ECD_KEY } from '$env/static/private';

/**
 * rengoku_data.binは、ECD（暗号）の中にJPK（圧縮）、その中に狩煉道データ（"rot"で始まる）という作りになっている
 *
 * ECD: 16byteのヘッダー（マジック、鍵の番号、ファイル名のハッシュ、サイズ、CRC32）＋本体
 * JPK: 16byteのヘッダー（マジック、版、種類、本体の位置、解凍後のサイズ）＋本体
 */
const ECD_MAGIC = 0x1a646365;
const ECD_KEY_INDEX = 4;
const JPK_MAGIC = 0x1a524b4a;
const JPK_LZ = 3;
const ROTATION_MAGIC = 0x1a746f72;
const LEGACY_MAGIC = 0x1a666572;
const HEADER_SIZE = 16;
const MAX_FILE_SIZE = 0x40000; // クライアントの受信バッファのサイズ
const FILE_NAME = 'RENGOKU_DATA.BIN';
const INVALID_MSG = 'The file is not a valid rengoku_data.bin.';

/**
 * CRC32を計算する
 *
 * @param {Uint8Array} data 対象のデータ
 * @param {number} [seed] 続きから計算する場合の、それまでのCRC32
 * @returns {number} CRC32
 */
const crc32 = (data: Uint8Array, seed: number = 0): number => {
    let crc = ~seed;

    for (const byte of data) {
        crc ^= byte;
        for (let i = 0; i < 8; i++) {
            crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
    }

    return ~crc >>> 0;
};

/**
 * ECDの1byteごとの鍵を作る関数を用意する
 *
 * @param {number} crc 暗号化前のデータのCRC32
 * @returns {() => number} 呼び出すたびに次の鍵を返す関数
 */
const ecdKeyStream = (crc: number): (() => number) => {
    const [multiplier, increment] = ECD_KEY.split(',').map(Number);

    if (!multiplier || !increment) {
        throw new Error('ECD_KEY is not set on the server.');
    }

    let state = (crc << 16) | (crc >>> 16) | 1;

    return () => (state = (Math.imul(state, multiplier) + increment) >>> 0);
};

/**
 * ECDを復号する
 *
 * @param {Uint8Array} file ECDのファイル
 * @returns {Uint8Array} 復号したデータ
 */
const decryptEcd = (file: Uint8Array): Uint8Array => {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);

    if (file.length < HEADER_SIZE || view.getUint32(0, true) !== ECD_MAGIC || view.getUint16(4, true) !== ECD_KEY_INDEX) {
        throw new Error(INVALID_MSG);
    }

    const crc = view.getUint32(12, true);
    const nextKey = ecdKeyStream(crc);
    let previous = nextKey() & 0xff;

    const data = file.slice(HEADER_SIZE, HEADER_SIZE + view.getUint32(8, true)).map((byte) => {
        let key = nextKey();
        let high = previous ^ byte;
        let low = high >> 4;

        for (let i = 0; i < 8; i++) {
            [high, low] = [low, (high ^ key ^ low) & 0xff];
            key >>>= 4;
        }

        return (previous = ((low & 0xf) | (high << 4)) & 0xff);
    });

    if (crc32(data) !== crc) {
        throw new Error(INVALID_MSG);
    }

    return data;
};

/**
 * ECDに暗号化する
 *
 * @param {Uint8Array} data 対象のデータ
 * @returns {Uint8Array} ECDのファイル
 */
const encryptEcd = (data: Uint8Array): Uint8Array => {
    const crc = crc32(data);
    const nextKey = ecdKeyStream(crc);
    let previous = nextKey() & 0xff;

    const file = new Uint8Array(HEADER_SIZE + data.length);
    const view = new DataView(file.buffer);
    view.setUint32(0, ECD_MAGIC, true);
    view.setUint16(4, ECD_KEY_INDEX, true);
    view.setUint16(6, ~crc32(new TextEncoder().encode(FILE_NAME), ~crc) >>> 7, true);
    view.setUint32(8, data.length, true);
    view.setUint32(12, crc, true);

    data.forEach((byte, i) => {
        const key = nextKey();
        let high = byte >> 4;
        let low = byte & 0xf;

        for (let shift = 28; shift >= 0; shift -= 4) {
            [high, low] = [(low ^ (key >>> shift) ^ high) & 0xf, high];
        }

        file[HEADER_SIZE + i] = (high | (low << 4)) ^ previous;
        previous = byte;
    });

    return file;
};

/**
 * JPKを解凍する
 *
 * @param {Uint8Array} file JPKのファイル
 * @returns {Uint8Array} 解凍したデータ
 */
const decompressJpk = (file: Uint8Array): Uint8Array => {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);

    if (file.length < HEADER_SIZE || view.getUint32(0, true) !== JPK_MAGIC || view.getUint16(6, true) !== JPK_LZ) {
        throw new Error(INVALID_MSG);
    }

    let position = view.getUint32(8, true);
    const size = view.getUint32(12, true);
    const output: number[] = [];
    let flags = 0;
    let restFlags = 0;

    const readByte = (): number => {
        if (position >= file.length) {
            throw new Error(INVALID_MSG);
        }

        return file[position++];
    };

    const readBit = (): number => {
        if (!restFlags) {
            flags = readByte();
            restFlags = 8;
        }

        return (flags >> --restFlags) & 1;
    };

    const copy = (distance: number, length: number): void => {
        if (distance > output.length) {
            throw new Error(INVALID_MSG);
        }

        for (let i = 0; i < length; i++) {
            output.push(output[output.length - distance]);
        }
    };

    while (output.length < size) {
        if (!readBit()) {
            output.push(readByte());
        } else if (!readBit()) {
            const length = (readBit() << 1) | readBit();
            copy(readByte() + 1, length + 3);
        } else {
            const high = readByte();
            const distance = (((high & 0x1f) << 8) | readByte()) + 1;

            if (high >> 5) {
                copy(distance, (high >> 5) + 2);
            } else if (!readBit()) {
                copy(distance, ((readBit() << 3) | (readBit() << 2) | (readBit() << 1) | readBit()) + 10);
            } else {
                const length = readByte();

                if (length === 0xff) {
                    // 圧縮していないデータの並び
                    for (let i = 0; i < distance + 0x1a; i++) {
                        output.push(readByte());
                    }
                } else {
                    copy(distance, length + 0x1a);
                }
            }
        }
    }

    return Uint8Array.from(output.slice(0, size));
};

/**
 * JPKに圧縮する
 *
 * @param {Uint8Array} data 対象のデータ
 * @returns {Uint8Array} JPKのファイル
 */
const compressJpk = (data: Uint8Array): Uint8Array => {
    const output: number[] = new Array(HEADER_SIZE).fill(0);
    const positions = new Map<number, number[]>(); // 3byteの並びごとの、これまでに出てきた位置
    let flagsPosition = 0;
    let restFlags = 0;

    const writeBits = (...bits: number[]): void => {
        for (const bit of bits) {
            if (!restFlags) {
                flagsPosition = output.push(0) - 1;
                restFlags = 8;
            }

            output[flagsPosition] |= bit << --restFlags;
        }
    };

    const keyAt = (i: number): number => (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];

    for (let i = 0; i < data.length; ) {
        const maxLength = Math.min(280, data.length - i);
        const candidates = (maxLength >= 3 && positions.get(keyAt(i))) || [];
        let length = 0;
        let distance = 0;

        // 新しい位置から64か所まで見て、最も長く一致する所を探す
        for (let c = candidates.length - 1; c >= Math.max(0, candidates.length - 64) && i - candidates[c] <= 0x2000 && length < maxLength; c--) {
            let matched = 0;
            while (matched < maxLength && data[candidates[c] + matched] === data[i + matched]) {
                matched++;
            }

            if (matched > length) {
                length = matched;
                distance = i - candidates[c];
            }
        }

        if (length < 3) {
            writeBits(0);
            output.push(data[i]);
            length = 1;
        } else if (length <= 6 && distance <= 0x100) {
            writeBits(1, 0, (length - 3) >> 1, (length - 3) & 1);
            output.push(distance - 1);
        } else {
            writeBits(1, 1);
            output.push((length <= 9 ? (length - 2) << 5 : 0) | ((distance - 1) >> 8), (distance - 1) & 0xff);

            if (length >= 26) {
                writeBits(1);
                output.push(length - 26);
            } else if (length >= 10) {
                const rest = length - 10;
                writeBits(0, rest >> 3, (rest >> 2) & 1, (rest >> 1) & 1, rest & 1);
            }
        }

        for (const end = i + length; i < end; i++) {
            if (i < data.length - 2) {
                const key = keyAt(i);
                const list = positions.get(key);
                list ? list.push(i) : positions.set(key, [i]);
            }
        }
    }

    const file = Uint8Array.from(output);
    const view = new DataView(file.buffer);
    view.setUint32(0, JPK_MAGIC, true);
    view.setUint16(4, 0x108, true);
    view.setUint16(6, JPK_LZ, true);
    view.setUint32(8, HEADER_SIZE, true);
    view.setUint32(12, data.length, true);

    return file;
};

/**
 * rengoku_data.binから狩煉道データを取り出す
 *
 * @param {Uint8Array} file rengoku_data.binの中身
 * @returns {Uint8Array} 狩煉道データ
 */
export const unpackHuntingRoad = (file: Uint8Array): Uint8Array => {
    const data = decompressJpk(decryptEcd(file));
    const magic = data.length >= 4 ? new DataView(data.buffer).getUint32(0, true) : 0;

    if (magic === LEGACY_MAGIC) {
        throw new Error('The file is in the old format, which has only one mode. Use the rengoku_data.bin that contains Normal, Advanced and Extreme.');
    }

    if (magic !== ROTATION_MAGIC) {
        throw new Error(INVALID_MSG);
    }

    return data;
};

/**
 * 狩煉道データをrengoku_data.binの形にする
 *
 * @param {Uint8Array} data 狩煉道データ
 * @returns {Uint8Array} rengoku_data.binの中身
 */
export const packHuntingRoad = (data: Uint8Array): Uint8Array => {
    if (data.length < 4 || new DataView(data.buffer, data.byteOffset).getUint32(0, true) !== ROTATION_MAGIC) {
        throw new Error('The Hunting Road data is broken.');
    }

    const file = encryptEcd(compressJpk(data));

    if (file.length > MAX_FILE_SIZE) {
        throw new Error(`The file is too large for the client (${file.length} / ${MAX_FILE_SIZE} bytes).`);
    }

    return file;
};
