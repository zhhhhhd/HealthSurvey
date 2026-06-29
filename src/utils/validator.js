// src/utils/validator.js

// 1. 基础工具函数
const validateChinaID = (id) => {
  if (!id || typeof id !== 'string') return false
  const city = {11:"北京",12:"天津",13:"河北",14:"山西",15:"内蒙古",21:"辽宁",22:"吉林",23:"黑龙江",31:"上海",32:"江苏",33:"浙江",34:"安徽",35:"福建",36:"江西",37:"山东",41:"河南",42:"湖北",43:"湖南",44:"广东",45:"广西",46:"海南",50:"重庆",51:"四川",52:"贵州",53:"云南",54:"西藏",61:"陕西",62:"甘肃",63:"青海",64:"宁夏",65:"新疆",71:"台湾",81:"香港",82:"澳门",91:"国外"}
  if (!city[id.substr(0, 2)] || !/^\d{17}(\d|X|x)$/.test(id)) return false
  const factor = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
  const parity = [1, 0, 'X', 9, 8, 7, 6, 5, 4, 3, 2]
  let sum = 0
  for (let i = 0; i < 17; i++) {
    sum += parseInt(id[i]) * factor[i]
  }
  return parity[sum % 11] == id[17].toUpperCase()
}

const getNumberStatus = (val, min, max) => {
  if (val === null || val === undefined || val === '') return 'empty'
  if (min !== undefined && val < min) return 'error'
  if (max !== undefined && val > max) return 'error'
  return 'ok'
}

// 提交时统一从这里分发校验，错误提示也集中从这里往外抛。
export const validateItem = (item, val, context = {}) => {
  const { title, type } = item
  
  // 2.1 必填检查
  const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)
  if (isEmpty) {
    return { valid: false, msg: `必填项【${title}】未填写` }
  }

  // 2.2 扩展选项 (其他) 检查
  if (item.hasOther && (val === '__other__' || (Array.isArray(val) && val.includes('__other__')))) {
    if (!context.otherVal) {
      return { valid: false, msg: `【${title}】选择了“其他”，请填写具体内容` }
    }
  }

  // 2.3 各类特定题型检查
  switch (type) {
    case 'id-card':
      if (val.length !== 18) return { valid: false, msg: `【${title}】位数错误，身份证应为18位` }
      if (!validateChinaID(val)) return { valid: false, msg: `【${title}】格式无效，请核对身份证号` }
      break

    case 'number':
      if (getNumberStatus(val, item.min, item.max) === 'error') {
        return { valid: false, msg: `【${title}】数值超出范围 (${item.min}~${item.max})` }
      }
      break

    case 'matrix-mixed':
      return checkMatrixMixed(item, val)

    case 'matrix-ffq':
      return checkMatrixFFQ(item, val)
      
    case 'dietary-recall':
      return checkDietaryRecall(item, val)

    case 'dietary-recall-nutrition':
      return checkDietaryRecallNutrition(item, val)
  }

  return { valid: true }
}

// 复杂题型的校验拆开写，主要是为了让提交失败时能给出更具体的提示。

function checkMatrixMixed(item, val) {
  const rows = item.rows || []
  const cols = item.columns || []
  const parsedCols = cols.map(c => {
    const parts = c.split(/[|｜]/)
    let min, max
    if (parts[1] === 'number' && parts[2]) {
      const r = parts[2].split('-')
      min = Number(r[0]); max = Number(r[1])
    }
    return { label: parts[0].trim(), type: parts[1], min, max }
  })
  
  for (const r of rows) {
    for (const col of parsedCols) {
      const cellVal = val?.[r]?.[col.label]
      if (cellVal === undefined || cellVal === null || cellVal === '') {
        return { valid: false, msg: `【${item.title}】存在未填写的项目` }
      }
      if (col.type === 'number') {
        if (getNumberStatus(cellVal, col.min, col.max) === 'error') {
          return { valid: false, msg: `【${item.title}】${r}-${col.label} 数值超限` }
        }
      }
    }
  }
  return { valid: true }
}

function checkMatrixFFQ(item, val) {
  const rows = item.rows || []
  const freqLimit = item.freqLimit ? Number(item.freqLimit) : 10
  const min = (item.min !== undefined) ? item.min : 0
  const max = (item.max !== undefined) ? item.max : 1000

  for (const rStr of rows) {
    const foodName = rStr.split(/[|｜]/)[0]
    const record = val?.[foodName]
    
    if (!record || !record.freq) return { valid: false, msg: `【${item.title}】请选择 ${foodName} 的频率` }
    
    // 旧模版和新模版对“从不食用”的文案不完全一样，
    // 这里统一兜住两种写法，避免升级模版后把旧数据判错。
    const isNever = ['从不', '不吃/极少'].includes(record.freq)

    if (!isNever) {
      // 高频项最容易因为手误多输一个 0，这里只对“每天”做硬上限，
      // 周/月频率先不过度约束，避免把真实特殊饮食习惯拦掉。
      if (['每天'].includes(record.freq) && record.times > freqLimit) {
        return { valid: false, msg: `【${item.title}】${foodName} 每天 ${record.times} 次，超过了设定的上限` }
      }

      // 这里显式保留 0 的判断分支，
      // 否则 JS 里的 falsy 规则会把合法输入也一起吞掉。
      if (!record.times && record.times !== 0) return { valid: false, msg: `【${item.title}】${foodName} 选择了吃，请填写次数` }
      if (!record.amount && record.amount !== 0) return { valid: false, msg: `【${item.title}】${foodName} 选择了吃，请填写食用量` }
      
      if (getNumberStatus(record.amount, min, max) === 'error') {
        return { valid: false, msg: `【${item.title}】${foodName} 食用量 ${record.amount} 超限` }
      }
    }
  }
  return { valid: true }
}

function checkDietaryRecall(item, val) {
  return checkDietaryRecallBase(item, val, false)
}

function checkDietaryRecallNutrition(item, val) {
  return checkDietaryRecallBase(item, val, true)
}

function checkDietaryRecallBase(item, val, requireNutritionMatch = false) {
  const meals = val || []
  const min = (item.min !== undefined) ? item.min : 0
  const max = (item.max !== undefined) ? item.max : 2000

  if (meals.length === 0) return { valid: false, msg: `【${item.title}】至少需要记录一次进食` }
  
  for (let i = 0; i < meals.length; i++) {
    const meal = meals[i]
    if (!meal.time) return { valid: false, msg: `【${item.title}】第${i + 1}餐 缺少就餐时间` }
    if (!meal.place) return { valid: false, msg: `【${item.title}】第${i + 1}餐 缺少就餐地点` }
    if (!meal.foods || meal.foods.length === 0) return { valid: false, msg: `【${item.title}】第${i + 1}餐 没有添加食物` }
    
    for (let j = 0; j < meal.foods.length; j++) {
      const food = meal.foods[j]
      if (!food.name) return { valid: false, msg: `【${item.title}】第${i + 1}餐 缺少食物名称` }
      if (!food.ingredient) return { valid: false, msg: `【${item.title}】第${i + 1}餐 缺少原料名称` }
      if (food.amount === null || food.amount === '') return { valid: false, msg: `【${item.title}】第${i + 1}餐 缺少进食量` }
      if (getNumberStatus(food.amount, min, max) === 'error') return { valid: false, msg: `【${item.title}】${food.name} 进食量超限` }
      if (requireNutritionMatch && food.match?.status !== 'matched') {
        return { valid: false, msg: `【${item.title}】${food.name || `第${j + 1}项食物`} 尚未确认成分匹配` }
      }
    }
  }
  return { valid: true }
}
