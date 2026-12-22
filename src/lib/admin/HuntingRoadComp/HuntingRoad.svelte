<script module lang="ts">
    import type { HuntingRoadData } from '$types';

    // 別のメニューへ移動しても編集内容を残すため、コンポーネントの外に置く
    let road: HuntingRoadData | null = $state(null);
    let fileName = $state('');
    let savedRoad = ''; // 最後に開いた、もしくは書き出した時の内容
</script>

<script lang="ts">
    import { applyAction, enhance } from '$app/forms';
    import { HuntingRoadModeNames } from '$types';
    import { buildHuntingRoad, closeMsgDisplay, msgClosed, onSubmit, parseHuntingRoad, timeOut, validateHuntingRoad } from '$utils/client';
    import HuntingRoadFloors from './HuntingRoadFloors.svelte';
    import HuntingRoadPoints from './HuntingRoadPoints.svelte';
    import HuntingRoadRotation from './HuntingRoadRotation.svelte';
    import HuntingRoadSpawns from './HuntingRoadSpawns.svelte';

    const sections = { floors: 'Floors', spawns: 'Spawn Tables', points: 'RdP' };
    let openForm: HTMLFormElement;
    let fileInput: HTMLInputElement;
    let errors: string[] = $state([]); // 直さないと書き出せない問題
    let modeIndex = $state(0);
    let isSolo = $state(false);
    let section: keyof typeof sections = $state('floors');

    const stageKey = $derived(isSolo && modeIndex === 0 ? 'solo' : 'multi');

    /**
     * 書き出していない変更があるかどうかを確かめる
     *
     * @returns {boolean} ある場合はtrue
     */
    const isEdited = (): boolean => !!road && JSON.stringify(road) !== savedRoad;

    /**
     * base64の文字列をバイナリデータに戻す
     *
     * @param {string} text base64の文字列
     * @returns {Uint8Array} バイナリデータ
     */
    const decodeBase64 = (text: string): Uint8Array => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

    /**
     * rengoku_data.binをダウンロードさせる
     *
     * @param {Uint8Array} file ファイルの中身
     */
    const downloadFile = (file: Uint8Array): void => {
        const url = URL.createObjectURL(new Blob([file]));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'rengoku_data.bin';
        a.click();
        URL.revokeObjectURL(url);
    };
</script>

<svelte:window
    onbeforeunload={(e) => {
        if (isEdited()) {
            e.preventDefault();
        }
    }}
/>

{#snippet toggleButtons(items: [string, boolean, () => void][])}
    <div class="temp_operation_area_toggle_btn_group">
        {#each items as [text, selected, select]}
            <button class="temp_operation_area_toggle_btn" class:selected type="button" onclick={select}>{text}</button>
        {/each}
    </div>
{/snippet}

<h2>
    <span class="material-symbols-outlined">swords</span>
    Hunting Road Data
</h2>

<div class="console_contents">
    <div class="temp_operation_area">
        <form
            bind:this={openForm}
            action="?/openHuntingRoad"
            method="POST"
            enctype="multipart/form-data"
            use:enhance={({ formData }) => {
                const { name } = formData.get('file') as File;
                onSubmit.set(true);
                $timeOut && closeMsgDisplay($timeOut);

                return async ({ result }) => {
                    msgClosed.set(false);
                    onSubmit.set(false);
                    openForm.reset(); // 同じファイルをもう一度選べるようにする
                    await applyAction(result);

                    if (result.type === 'success') {
                        road = parseHuntingRoad(decodeBase64(String(result.data?.huntingRoadFile)));
                        savedRoad = JSON.stringify(road);
                        fileName = name;
                        errors = [];
                    }
                };
            }}
        >
            <input
                bind:this={fileInput}
                name="file"
                type="file"
                accept=".bin"
                style="display: none;"
                onchange={() => {
                    if (!isEdited() || confirm('Your changes have not been exported and will be lost. Open another file?')) {
                        openForm.requestSubmit();
                    } else {
                        openForm.reset();
                    }
                }}
            />
            <button class="green_btn" type="button" onclick={() => fileInput.click()}>
                <span class="btn_icon material-symbols-outlined">upload_file</span>
                <span class="btn_text">Open File</span>
            </button>
        </form>

        <form
            action="?/exportHuntingRoad"
            method="POST"
            enctype="multipart/form-data"
            use:enhance={({ formData, cancel }) => {
                if (!road) {
                    return cancel();
                }

                errors = validateHuntingRoad(road);
                if (errors.length) {
                    return cancel();
                }

                const exportedRoad = JSON.stringify(road);
                formData.set('file', new Blob([buildHuntingRoad(road)]));
                onSubmit.set(true);
                $timeOut && closeMsgDisplay($timeOut);

                return async ({ result }) => {
                    msgClosed.set(false);
                    onSubmit.set(false);
                    await applyAction(result);

                    if (result.type === 'success') {
                        downloadFile(decodeBase64(String(result.data?.huntingRoadFile)));
                        savedRoad = exportedRoad;
                    }
                };
            }}
        >
            <button class="blue_btn" class:disabled_elm={!road} type="submit">
                <span class="btn_icon material-symbols-outlined">download</span>
                <span class="btn_text">Export</span>
            </button>
        </form>

        {#if road}
            <p class="hunting_road_file">{fileName}</p>
        {/if}
    </div>

    {#if errors.length}
        <div class="hunting_road_errors" role="alert">
            <p>The file can't be exported until these are fixed:</p>
            <ul>
                {#each errors as error}
                    <li>{error}</li>
                {/each}
            </ul>
        </div>
    {/if}

    <p class="hunting_road_note">Open the distributed rengoku_data.bin, edit it, then export it. Nothing is saved on this site.</p>
    <p class="hunting_road_note">To apply it, replace rengoku_data.bin in the "bin" folder of the game server and restart the server.</p>
</div>

{#if road}
    <h2>
        <span class="material-symbols-outlined">calendar_month</span>
        Rotation
    </h2>

    <div class="console_contents">
        <HuntingRoadRotation bind:road />
    </div>

    <h2>
        <span class="material-symbols-outlined">stairs</span>
        Mode Settings
    </h2>

    <div class="console_contents">
        <div class="temp_operation_area hunting_road_tabs">
            {@render toggleButtons(HuntingRoadModeNames.map((name, i) => [name, modeIndex === i, () => (modeIndex = i)]))}

            {@render toggleButtons(Object.entries(sections).map(([key, text]) => [text, section === key, () => (section = key as keyof typeof sections)]))}

            {#if modeIndex === 0 && section !== 'points'}
                {@render toggleButtons([
                    ['Multiplayer', !isSolo, () => (isSolo = false)],
                    ['Solo', isSolo, () => (isSolo = true)],
                ])}
            {/if}
        </div>

        {#if modeIndex !== 0}
            <p class="hunting_road_note">The solo quest always uses Normal, so {HuntingRoadModeNames[modeIndex]} only has multiplayer settings.</p>
        {/if}

        <!-- モードを切り替えた時に、選んでいた出現の表の番号などを初期化する -->
        {#key `${modeIndex}${stageKey}`}
            {#if section === 'floors'}
                <HuntingRoadFloors bind:stage={road.modes[modeIndex][stageKey]} />
            {:else if section === 'spawns'}
                <HuntingRoadSpawns bind:stage={road.modes[modeIndex][stageKey]} />
            {:else}
                <HuntingRoadPoints bind:mode={road.modes[modeIndex]} hasSolo={modeIndex === 0} />
            {/if}
        {/key}
    </div>
{/if}
