<script lang="ts">
    import { HuntingRoadDifficulties, HuntingRoadSmallMonsters, HuntingRoadStatuses, type HuntingRoadSpawn, type HuntingRoadStageProps } from '$types';
    import { MAX_SPAWN_ROWS } from '$utils/client';
    import HuntingRoadMonster from './HuntingRoadMonster.svelte';

    let { stage = $bindable() }: HuntingRoadStageProps = $props();
    let tableIndex = $state(0);

    const spawns = $derived(stage.spawnTables[tableIndex]);
    const totalWeight = $derived(spawns.reduce((sum, { weight }) => sum + (weight || 0), 0));
    const floorsByTable = $derived(stage.spawnTables.map((_, table) => stage.floors.flatMap(({ spawnTable }, i) => (spawnTable === table ? [i + 1] : []))));

    const options = {
        alwaysFirst: { text: 'Always first', help: 'Always offered as the first choice, regardless of its weight.' },
        bonusStage: {
            text: 'Bonus Stage',
            help: 'Its weight is raised by Road Skills. Leave the monsters as None and set Minions to Shakalaka x9. The one with King Shakalaka has weight 0 and sometimes replaces it.',
        },
        releaseCheck: { text: 'Release check', help: 'Not offered until the Zenith is released in the game schedule.' },
    };

    /**
     * 階の並びを短く書く（例: 1-3, 5）
     *
     * @param {number[]} floors 階（小さい順）
     * @returns {string} 短く書いた並び
     */
    const formatFloors = (floors: number[]): string => {
        const starts = floors.filter((floor) => !floors.includes(floor - 1));
        const ends = floors.filter((floor) => !floors.includes(floor + 1));

        return starts.map((start, i) => (start === ends[i] ? start : `${start}-${ends[i]}`)).join(', ');
    };

    /**
     * 今の出現の表を写して、新しい出現の表を作る
     */
    const duplicateTable = (): void => {
        tableIndex = stage.spawnTables.push(spawns.map((spawn) => ({ ...spawn }))) - 1;
    };

    /**
     * 今の出現の表を消す\
     * 後ろの表の番号が1つずつ前にずれるため、階の設定も直す
     */
    const deleteTable = (): void => {
        const deleted = tableIndex;
        tableIndex = Math.max(0, deleted - 1);
        stage.spawnTables.splice(deleted, 1);
        stage.floors.forEach((floor) => {
            if (floor.spawnTable > deleted) {
                floor.spawnTable--;
            }
        });
    };

    /**
     * 最後の行を写して、新しい行を作る
     */
    const addRow = (): void => {
        const { length } = spawns;
        spawns.push(
            length
                ? { ...spawns[length - 1] }
                : { monster1: 0, status1: 10, monster2: 0, status2: 0, difficulty: 53, smallMonsters: 0xffffffff, weight: 1, alwaysFirst: false, bonusStage: false, releaseCheck: false },
        );
    };
</script>

<!-- 一覧にない値が入っていた場合は、その値も選択肢に加える -->
{#snippet select(spawn: HuntingRoadSpawn, key: 'status1' | 'status2' | 'difficulty' | 'smallMonsters', list: Map<number, string>, label: string)}
    <select bind:value={spawn[key]} aria-label={label}>
        {#each list as [value, text]}
            <option {value}>{text}</option>
        {/each}
        {#if !list.has(spawn[key])}
            <option value={spawn[key]}>{spawn[key]}</option>
        {/if}
    </select>
{/snippet}

<div class="hunting_road_buttons">
    <label class="hunting_road_field">
        Spawn table
        <select bind:value={tableIndex}>
            {#each floorsByTable as floors, table}
                <option value={table}>{table} ({floors.length ? `Floor ${formatFloors(floors)}` : 'Not used'})</option>
            {/each}
        </select>
    </label>

    <button class="green_btn" type="button" onclick={duplicateTable}>
        <span class="btn_icon material-symbols-outlined">content_copy</span>
        <span class="btn_text">Duplicate Table</span>
    </button>

    <button class="red_btn" class:disabled_elm={floorsByTable[tableIndex].length > 0 || stage.spawnTables.length <= 1} type="button" onclick={deleteTable}>
        <span class="btn_icon material-symbols-outlined">delete</span>
        <span class="btn_text">Delete Table</span>
    </button>
</div>

<p class="hunting_road_note">Each floor offers two rows of its table to choose from. The higher the weight, the more often a row is offered (%: chance to be the first one picked).</p>
<p class="hunting_road_note">Only tables that no floor uses can be deleted.</p>
<p class="hunting_road_note">
    <b>Status / Difficulty</b>: For a Zenith, choose 16: Zenith and one of Zenith ★1 to ★4. For other monsters, choose 10: Regular and the same difficulty as the other rows.
</p>
<p class="hunting_road_note">
    <b>Minions</b>: Small monsters that appear together. Choose None for most rows, and Blango x3 for Blangonga. King Shakalaka also comes with nine Shakalakas. Both Shakalaka groups are only for
    Bonus Stages.
</p>
{#each Object.values(options) as { text, help }}
    <p class="hunting_road_note"><b>{text}</b>: {help}</p>
{/each}

<div class="console_contents_table_wrapper">
    <table class="console_contents_table no_mobile_scroll hunting_road_table spawns">
        <thead class="console_contents_table_head">
            <tr class="table_row">
                <th class="console_contents_table_head_header monster">Monster 1 / 2</th>
                <th class="console_contents_table_head_header status">Status 1 / 2</th>
                <th class="console_contents_table_head_header difficulty">Difficulty / Minions</th>
                <th class="console_contents_table_head_header weight">Weight</th>
                <th class="console_contents_table_head_header">Options</th>
                <th class="console_contents_table_head_header delete"></th>
            </tr>
        </thead>

        <tbody>
            {#each spawns as spawn, i (spawn)}
                <tr class="table_row">
                    <td class="console_contents_table_data">
                        <HuntingRoadMonster bind:id={spawn.monster1} label={`Row ${i + 1} monster 1`} />
                        <HuntingRoadMonster bind:id={spawn.monster2} label={`Row ${i + 1} monster 2`} />
                    </td>
                    <td class="console_contents_table_data">
                        {@render select(spawn, 'status1', HuntingRoadStatuses, `Row ${i + 1} status 1`)}
                        {@render select(spawn, 'status2', HuntingRoadStatuses, `Row ${i + 1} status 2`)}
                    </td>
                    <td class="console_contents_table_data">
                        {@render select(spawn, 'difficulty', HuntingRoadDifficulties, `Row ${i + 1} difficulty`)}
                        {@render select(spawn, 'smallMonsters', HuntingRoadSmallMonsters, `Row ${i + 1} minions`)}
                    </td>
                    <td class="console_contents_table_data">
                        <input class="hunting_road_number" type="number" min="0" bind:value={spawn.weight} aria-label={`Row ${i + 1} weight`} />
                        <span class="hunting_road_chance">{spawn.alwaysFirst || !totalWeight ? '-' : `${(((spawn.weight || 0) / totalWeight) * 100).toFixed(1)}%`}</span>
                    </td>
                    <td class="console_contents_table_data">
                        {#each Object.entries(options) as [key, { text }]}
                            <label class="hunting_road_check"><input type="checkbox" bind:checked={spawn[key as keyof typeof options]} />{text}</label>
                        {/each}
                    </td>
                    <td class="console_contents_table_data">
                        <button class="material-symbols-outlined" type="button" aria-label={`Delete row ${i + 1}`} onclick={() => spawns.splice(i, 1)}>delete</button>
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</div>

<div class="hunting_road_buttons">
    <button class="green_btn" class:disabled_elm={spawns.length >= MAX_SPAWN_ROWS} type="button" onclick={addRow}>
        <span class="btn_icon material-symbols-outlined">add</span>
        <span class="btn_text">Add Row</span>
    </button>
    <p class="hunting_road_file">{spawns.length} / {MAX_SPAWN_ROWS} rows</p>
</div>
