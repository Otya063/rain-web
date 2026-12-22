<script lang="ts">
    import { HuntingRoadMonsters, type HuntingRoadMonsterProps } from '$types';
    import { huntingRoadMonsterName } from '$utils/client';

    let { id = $bindable(), label }: HuntingRoadMonsterProps = $props();
    let opened = $state(false); // 表には最大200個並ぶため、使う時まで選択肢を作らない

    // なし以外は名前の順に並べる
    const monsters = $derived(opened ? [...HuntingRoadMonsters].sort(([a, nameA], [b, nameB]) => (a && b ? nameA.localeCompare(nameB) : a - b)) : []);
    const open = (): boolean => (opened = true);
</script>

<select class="hunting_road_monster" bind:value={id} aria-label={label} onpointerenter={open} onfocus={open}>
    {#each monsters as [monster, name] (monster)}
        <option value={monster}>{name}</option>
    {/each}
    {#if !opened || !HuntingRoadMonsters.has(id)}
        <option value={id}>{huntingRoadMonsterName(id)}</option>
    {/if}
</select>
