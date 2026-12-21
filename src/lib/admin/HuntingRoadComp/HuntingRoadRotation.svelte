<script lang="ts">
    import { DateTime } from 'luxon';
    import { HuntingRoadModeNames, type HuntingRoadRotationProps } from '$types';

    let { road = $bindable() }: HuntingRoadRotationProps = $props();
    const timezone = 'Asia/Tokyo';
    const daySeconds = 86400;
    const now = Math.floor(Date.now() / 1000);

    // 今使われているモードと、順番の最初に戻った日時（クライアントと同じ求め方）
    const slot = $derived(Math.floor((now - road.start) / road.period));
    const currentIndex = $derived(((slot % road.rotation.length) + road.rotation.length) % road.rotation.length);
    const cycleStart = $derived(road.start + (slot - currentIndex) * road.period);

    /**
     * 順番の何番目かから、そのモードが始まる日を求める
     *
     * @param {number} index 順番の何番目か（0から）
     * @returns {string} 始まる日（日数が未入力の場合はハイフン）
     */
    const startDate = (index: number): string => (road.period ? DateTime.fromSeconds(cycleStart + index * road.period, { zone: timezone }).toFormat('yyyy/MM/dd') : '-');
</script>

<dl class="console_contents_list">
    <dt class="contents_term">Start (JST)</dt>
    <dd class="contents_desc">
        <div class="contents_desc_item">
            <p class="contents_desc_item_text">
                <input
                    type="datetime-local"
                    aria-label="Start (JST)"
                    value={DateTime.fromSeconds(road.start, { zone: timezone }).toFormat("yyyy-MM-dd'T'HH:mm")}
                    onchange={(e) => {
                        const date = DateTime.fromISO(e.currentTarget.value, { zone: timezone });

                        if (date.isValid) {
                            road.start = date.toSeconds();
                        }
                    }}
                />
            </p>
        </div>
    </dd>

    <dt class="contents_term">Days per Mode</dt>
    <dd class="contents_desc">
        <input
            class="hunting_road_number"
            type="number"
            min="1"
            aria-label="Days per Mode"
            value={road.period / daySeconds}
            onchange={(e) => (road.period = Math.round((e.currentTarget.valueAsNumber || 0) * daySeconds))}
        />
    </dd>

    <dt class="contents_term">Order</dt>
    <dd class="contents_desc">
        <ol class="hunting_road_rotation">
            {#each road.rotation as _, i}
                <li class="hunting_road_rotation_item" class:current={i === currentIndex}>
                    <span>{startDate(i)}{i === currentIndex ? ' (Now)' : ''}</span>
                    <select bind:value={road.rotation[i]} aria-label={`Mode ${i + 1}`}>
                        {#each HuntingRoadModeNames as name, mode}
                            <option value={mode}>{name}</option>
                        {/each}
                    </select>
                </li>
            {/each}
        </ol>

        <div class="hunting_road_buttons">
            <button class="green_btn" type="button" onclick={() => road.rotation.push(0)}>
                <span class="btn_icon material-symbols-outlined">add</span>
                <span class="btn_text">Add</span>
            </button>

            <button class="red_btn" class:disabled_elm={road.rotation.length <= 1} type="button" onclick={() => road.rotation.pop()}>
                <span class="btn_icon material-symbols-outlined">remove</span>
                <span class="btn_text">Remove Last</span>
            </button>
        </div>

        <p class="hunting_road_note">After the last one, the order starts again from the first.</p>
    </dd>
</dl>
