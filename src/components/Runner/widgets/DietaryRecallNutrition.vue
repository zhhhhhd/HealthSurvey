<template>
  <div class="dietary-recall-container">
    <a-alert
      v-if="!dataStore.isFoodCompositionLoaded"
      type="warning"
      show-icon
      style="margin-bottom: 12px"
      message="食物成分表尚未就绪，当前可先录入原始值，但提交前必须完成每项原料匹配。"
    />

    <div v-for="(meal, mealIndex) in localValue" :key="mealIndex" class="meal-block">
      <div class="meal-header">
        <span class="meal-seq">第 {{ mealIndex + 1 }} 餐</span>
        <a-space>
          <a-auto-complete
            :value="meal.time"
            :options="computedTimeOptions"
            placeholder="时间 (如 08:00)"
            style="width: 140px"
            :filter-option="false"
            @update:value="value => updateMealField(mealIndex, 'time', value)"
          />
          <a-auto-complete
            :value="meal.place"
            :options="computedPlaceOptions"
            placeholder="地点 (如 家)"
            style="width: 140px"
            :filter-option="false"
            @update:value="value => updateMealField(mealIndex, 'place', value)"
          />
          <a-button type="text" danger @click="removeMeal(mealIndex)" v-if="localValue.length > 1">删除</a-button>
        </a-space>
      </div>

      <table class="food-table">
        <thead>
          <tr>
            <th width="20%">食物名称</th>
            <th width="24%">原料名称</th>
            <th width="15%">进食量 (g/ml)</th>
            <th width="20%">成分匹配</th>
            <th width="10%">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(food, foodIndex) in meal.foods" :key="foodIndex">
            <td>
              <a-input
                :value="food.name"
                placeholder="食物名"
                @update:value="value => updateFoodField(mealIndex, foodIndex, 'name', value)"
              />
            </td>
            <td>
              <a-input
                :value="food.ingredient"
                placeholder="原料"
                @update:value="value => updateIngredient(mealIndex, foodIndex, value)"
              />
            </td>
            <td>
              <a-form-item-rest>
                <a-input-number
                  :value="food.amount"
                  :min="0"
                  style="width: 100%"
                  placeholder="数字"
                  :status="getNumberStatus(food.amount)"
                  @update:value="value => updateFoodField(mealIndex, foodIndex, 'amount', value)"
                />
              </a-form-item-rest>
            </td>
            <td>
              <div class="match-box" :class="{ matched: food.match?.status === 'matched' }">
                <a-select
                  :value="food.match?.itemId"
                  size="small"
                  style="width: 100%"
                  :options="getCandidateOptions(mealIndex, foodIndex)"
                  :disabled="!dataStore.isFoodCompositionLoaded || !getIngredientQuery(food)"
                  :placeholder="getMatchPlaceholder(food)"
                  @change="value => handleMatchSelectById(mealIndex, foodIndex, value)"
                />

                <template v-if="food.match?.status === 'matched'">
                  <div class="match-sub compact">{{ food.match.category || '未分类' }}</div>
                  <div class="match-preview compact">{{ getMatchPreview(food.match.nutrientsTotal) }}</div>
                </template>
                <div v-else-if="getIngredientQuery(food) && getCandidates(mealIndex, foodIndex).length === 0" class="match-empty compact">
                  未找到接近的标准食物，可修改原料后重试。
                </div>
                <div v-else-if="getIngredientQuery(food)" class="match-empty compact">
                  点击上方下拉框选择标准食物。
                </div>
                <div v-else class="match-empty compact">
                  先填写原料。
                </div>
              </div>
            </td>
            <td style="text-align: center;">
              <a-space direction="vertical" size="small">
                <a-button
                  v-if="food.match?.status === 'matched'"
                  size="small"
                  type="text"
                  danger
                  @click="clearMatch(mealIndex, foodIndex)"
                >
                  清除
                </a-button>
                <a-button type="link" size="small" @click="addFood(mealIndex)">+</a-button>
                <a-button type="text" size="small" danger @click="removeFood(mealIndex, foodIndex)" v-if="meal.foods.length > 1">-</a-button>
              </a-space>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <a-button type="dashed" block @click="addMeal" style="margin-top: 10px">
      + 添加新的餐次 (如加餐/夜宵)
    </a-button>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useDataStore } from '../../../stores/useDataStore'
import { buildNutritionMatch, refreshNutritionMatchTotals } from '../../../utils/foodComposition'

const props = defineProps(['value', 'question'])
const emit = defineEmits(['update:value'])

const dataStore = useDataStore()

const computedRange = computed(() => {
  const min = (props.question && props.question.min !== undefined && props.question.min !== null) ? Number(props.question.min) : 0
  const max = (props.question && props.question.max !== undefined && props.question.max !== null) ? Number(props.question.max) : 2000
  return { min, max }
})

const parseOptions = (arr, defaultList) => {
  const source = (arr && arr.length > 0) ? arr : defaultList
  return source.map(option => {
    const parts = option.split(/[|｜]/)
    return {
      value: parts[0].trim(),
      label: parts.length > 1 ? `${parts[1]} (${parts[0]})` : parts[0]
    }
  })
}

const computedTimeOptions = computed(() => parseOptions(props.question?.timeOptions, ['07:00|早餐', '12:00|午餐', '18:00|晚餐']))
const computedPlaceOptions = computed(() => parseOptions(props.question?.placeOptions, ['家', '食堂', '餐馆']))

const createFood = () => ({
  name: '',
  ingredient: '',
  amount: null,
  match: null
})

const defaultStructure = () => [{ time: '', place: '', foods: [createFood()] }]
const cloneValue = (value) => JSON.parse(JSON.stringify(value))

const localValue = ref(props.value ? cloneValue(props.value) : defaultStructure())
const candidateMap = ref({})
const MAX_CANDIDATES = 60

const getCandidateKey = (mealIndex, foodIndex) => `${mealIndex}-${foodIndex}`
const getIngredientQuery = (food) => String(food?.ingredient || '').trim()

const getNumberStatus = (value) => {
  if (value === null || value === undefined || value === '') return ''
  if (value < computedRange.value.min || value > computedRange.value.max) return 'error'
  return ''
}

const refreshCandidateList = (mealIndex, foodIndex) => {
  const key = getCandidateKey(mealIndex, foodIndex)
  const food = localValue.value?.[mealIndex]?.foods?.[foodIndex]
  const query = getIngredientQuery(food)

  if (!query || !dataStore.isFoodCompositionLoaded) {
    candidateMap.value[key] = []
    return
  }

  candidateMap.value[key] = dataStore.searchFoodComposition(query, MAX_CANDIDATES)
}

const refreshAllCandidates = () => {
  const nextMap = {}

  localValue.value.forEach((meal, mealIndex) => {
    ;(meal.foods || []).forEach((food, foodIndex) => {
      const query = getIngredientQuery(food)
      nextMap[getCandidateKey(mealIndex, foodIndex)] = (query && dataStore.isFoodCompositionLoaded)
        ? dataStore.searchFoodComposition(query, MAX_CANDIDATES)
        : []
    })
  })

  candidateMap.value = nextMap
}

const getCandidates = (mealIndex, foodIndex) => candidateMap.value[getCandidateKey(mealIndex, foodIndex)] || []

const getCandidateOptions = (mealIndex, foodIndex) => getCandidates(mealIndex, foodIndex).map(item => ({
  value: item.id,
  label: item.category ? `${item.name} ｜ ${item.category}` : item.name
}))

const getMatchPlaceholder = (food) => {
  if (!dataStore.isFoodCompositionLoaded) return '成分表未就绪'
  if (!getIngredientQuery(food)) return '先填写原料'
  return '点击选择标准食物'
}

const refreshAllMatches = () => {
  localValue.value.forEach(meal => {
    meal.foods.forEach(food => {
      if (food.match?.status === 'matched') {
        food.match = refreshNutritionMatchTotals(food.match, food.amount)
      }
    })
  })
}

const triggerUpdate = () => {
  refreshAllMatches()
  emit('update:value', cloneValue(localValue.value))
}

const updateMealField = (mealIndex, field, value) => {
  localValue.value[mealIndex][field] = value
  triggerUpdate()
}

const updateFoodField = (mealIndex, foodIndex, field, value) => {
  localValue.value[mealIndex].foods[foodIndex][field] = value
  triggerUpdate()
}

const updateIngredient = (mealIndex, foodIndex, value) => {
  const food = localValue.value[mealIndex].foods[foodIndex]
  food.ingredient = value

  const query = getIngredientQuery(food)
  if (!query || (food.match?.status === 'matched' && food.match.query !== query)) {
    food.match = null
  }

  refreshCandidateList(mealIndex, foodIndex)
  triggerUpdate()
}

const addMeal = () => {
  localValue.value.push({ time: '', place: '', foods: [createFood()] })
  refreshAllCandidates()
  triggerUpdate()
}

const removeMeal = (index) => {
  localValue.value.splice(index, 1)
  refreshAllCandidates()
  triggerUpdate()
}

const addFood = (mealIndex) => {
  localValue.value[mealIndex].foods.push(createFood())
  refreshAllCandidates()
  triggerUpdate()
}

const removeFood = (mealIndex, foodIndex) => {
  localValue.value[mealIndex].foods.splice(foodIndex, 1)
  refreshAllCandidates()
  triggerUpdate()
}

const selectCandidate = (mealIndex, foodIndex, item) => {
  const food = localValue.value?.[mealIndex]?.foods?.[foodIndex]
  if (!food) return

  food.match = buildNutritionMatch(item, food.amount, getIngredientQuery(food))
  triggerUpdate()
}

const handleMatchSelectById = (mealIndex, foodIndex, itemId) => {
  if (!itemId) {
    clearMatch(mealIndex, foodIndex)
    return
  }

  const item = dataStore.getFoodCompositionById(itemId)
  if (!item) return

  selectCandidate(mealIndex, foodIndex, item)
}

const clearMatch = (mealIndex, foodIndex) => {
  localValue.value[mealIndex].foods[foodIndex].match = null
  triggerUpdate()
}

const getMatchPreview = (totals) => {
  if (!totals) return ''

  return [
    `本次能量 ${totals['能量千卡'] || 0} kcal`,
    `蛋白 ${totals['蛋白质'] || 0} g`,
    `脂肪 ${totals['脂肪'] || 0} g`,
    `碳水 ${totals['碳水化合物'] || 0} g`
  ].join(' | ')
}

watch(() => props.value, (newVal) => {
  if (!newVal || newVal.length === 0) {
    localValue.value = defaultStructure()
    refreshAllCandidates()
    return
  }

  if (JSON.stringify(newVal) === JSON.stringify(localValue.value)) return

  localValue.value = cloneValue(newVal)
  refreshAllMatches()
  refreshAllCandidates()
}, { deep: true, immediate: true })

watch(() => dataStore.isFoodCompositionLoaded, () => {
  refreshAllCandidates()
})
</script>

<style scoped>
.dietary-recall-container { background: #fafafa; padding: 15px; border-radius: 8px; border: 1px solid #eee; }
.meal-block { background: white; border: 1px solid #e8e8e8; margin-bottom: 15px; padding: 10px; border-radius: 4px; }
.meal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px dashed #eee; }
.meal-seq { font-weight: bold; color: #1890ff; }
.food-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.food-table th { text-align: left; color: #999; font-size: 12px; padding: 5px; }
.food-table td { padding: 5px; vertical-align: top; }
.food-table td :deep(.ant-input),
.food-table td :deep(.ant-input-number),
.food-table td :deep(.ant-input-number-group-wrapper) {
  max-width: 100%;
}

.match-box {
  min-height: 0;
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  padding: 6px;
  background: #fafafa;
}

.match-box.matched {
  border-color: #91d5ff;
  background: #f0faff;
}

.match-title {
  font-weight: 600;
  color: #1f1f1f;
}

.match-sub {
  margin-top: 2px;
  color: #666;
  font-size: 12px;
}

.match-preview {
  margin-top: 6px;
  font-size: 12px;
  color: #389e0d;
}

.match-sub.compact {
  margin-top: 6px;
}

.match-preview.compact {
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.45;
}

.match-empty {
  color: #999;
  font-size: 12px;
  line-height: 1.6;
}

.match-empty.compact {
  margin-top: 6px;
  line-height: 1.4;
}
</style>
