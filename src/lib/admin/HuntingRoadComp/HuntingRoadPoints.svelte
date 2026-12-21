<script lang="ts">
    import type { HuntingRoadPointsProps } from '$types';
    import { huntingRoadMonsterName } from '$utils/client';
    import HuntingRoadMonster from './HuntingRoadMonster.svelte';

    let { mode = $bindable(), hasSolo }: HuntingRoadPointsProps = $props();
    const stars = [1, 2, 3, 4];

    // 階に出るのに、狩煉道ポイントの表に載っていないモンスター
    const missingMonsters = $derived.by(() => {
        const listed = mode.points.map(({ monster }) => monster);
        const spawned = (hasSolo ? [mode.multi, mode.solo] : [mode.multi]).flatMap(({ floors, spawnTables }) =>
            [...new Set(floors.map(({ spawnTable }) => spawnTable))].flatMap((table) => spawnTables[table].flatMap(({ monster1, monster2 }) => [monster1, monster2])),
        );

        return [...new Set(spawned)].filter((monster) => monster && !listed.includes(monster));
    });
</script>

<p class="hunting_road_note">RdP for killing each monster, before the multiplier of the floor. ★1 to ★4 are for Zeniths. An empty list makes the game use its built-in values.</p>
{#if missingMonsters.length}
    <p class="hunting_road_note">These monsters appear on the floors but give no RdP because they aren't in this list: <b>{missingMonsters.map(huntingRoadMonsterName).join(', ')}</b></p>
{/if}

<div class="console_contents_table_wrapper">
    <table class="console_contents_table no_mobile_scroll hunting_road_table points">
        <thead class="console_contents_table_head">
            <tr class="table_row">
                <th class="console_contents_table_head_header monster">Monster</th>
                <th class="console_contents_table_head_header">Regular</th>
                <th class="console_contents_table_head_header">Zenith</th>
                {#each stars as star}
                    <th class="console_contents_table_head_header">★{star}</th>
                {/each}
                <th class="console_contents_table_head_header delete"></th>
            </tr>
        </thead>

        <tbody>
            {#each mode.points as row, i (row)}
                <tr class="table_row">
                    <td class="console_contents_table_data"><HuntingRoadMonster bind:id={row.monster} label={`Row ${i + 1} monster`} /></td>
                    <td class="console_contents_table_data">
                        <input class="hunting_road_number" type="number" min="0" max="65535" bind:value={row.points[0]} aria-label={`Row ${i + 1} regular RdP`} />
                    </td>
                    <td class="console_contents_table_data"><input type="checkbox" bind:checked={row.zenith} aria-label={`Row ${i + 1} has Zenith`} /></td>
                    {#each stars as star}
                        <td class="console_contents_table_data">
                            <input class="hunting_road_number" type="number" min="0" max="65535" disabled={!row.zenith} bind:value={row.points[star]} aria-label={`Row ${i + 1} ★${star} RdP`} />
                        </td>
                    {/each}
                    <td class="console_contents_table_data">
                        <button class="material-symbols-outlined" type="button" aria-label={`Delete row ${i + 1}`} onclick={() => mode.points.splice(i, 1)}>delete</button>
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</div>

<div class="hunting_road_buttons">
    <button class="green_btn" type="button" onclick={() => mode.points.push({ monster: 0, zenith: false, points: [0, 0, 0, 0, 0] })}>
        <span class="btn_icon material-symbols-outlined">add</span>
        <span class="btn_text">Add Row</span>
    </button>
</div>
