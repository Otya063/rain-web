<script lang="ts">
    import type { HuntingRoadStageProps } from '$types';

    let { stage = $bindable() }: HuntingRoadStageProps = $props();
</script>

<label class="hunting_road_field">
    Loop start floor
    <input class="hunting_road_number" type="number" min="1" max={stage.floors.length - 1} bind:value={stage.loopStart} />
</label>
<p class="hunting_road_note">After the last floor, the quest goes back to the settings of this floor.</p>

<div class="console_contents_table_wrapper">
    <table class="console_contents_table no_mobile_scroll hunting_road_table">
        <thead class="console_contents_table_head">
            <tr class="table_row">
                <th class="console_contents_table_head_header">Floor</th>
                <th class="console_contents_table_head_header">Spawn Table</th>
                <th class="console_contents_table_head_header">Kill RdP Multiplier</th>
                <th class="console_contents_table_head_header">Part Break RdP Multiplier</th>
            </tr>
        </thead>

        <tbody>
            {#each stage.floors as floor, i}
                <tr class="table_row">
                    <td class="console_contents_table_data">{i + 1}</td>
                    <td class="console_contents_table_data">
                        <select bind:value={floor.spawnTable} aria-label={`Floor ${i + 1} spawn table`}>
                            {#each stage.spawnTables as _, table}
                                <option value={table}>{table}</option>
                            {/each}
                        </select>
                    </td>
                    <td class="console_contents_table_data">
                        <input class="hunting_road_number" type="number" min="0" step="any" bind:value={floor.killMultiplier} aria-label={`Floor ${i + 1} kill multiplier`} />
                    </td>
                    <td class="console_contents_table_data">
                        <input class="hunting_road_number" type="number" min="0" step="any" bind:value={floor.partMultiplier} aria-label={`Floor ${i + 1} part break multiplier`} />
                    </td>
                </tr>
            {/each}
        </tbody>
    </table>
</div>

<div class="hunting_road_buttons">
    <button class="green_btn" type="button" onclick={() => stage.floors.push({ ...stage.floors[stage.floors.length - 1] })}>
        <span class="btn_icon material-symbols-outlined">add</span>
        <span class="btn_text">Add Floor</span>
    </button>

    <button class="red_btn" class:disabled_elm={stage.floors.length <= 2} type="button" onclick={() => stage.floors.pop()}>
        <span class="btn_icon material-symbols-outlined">remove</span>
        <span class="btn_text">Remove Last Floor</span>
    </button>
</div>
