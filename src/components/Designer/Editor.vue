<template>
  <div class="designer-layout">
    
    <aside class="sidebar-left">
      <h3 class="panel-title"><Puzzle :size="14" style="vertical-align:-2px;margin-right:4px" /> 基础题型</h3>
      <div class="tool-list">
        <button class="tool-btn" @click="addQuestion('html')"><FileText :size="14" class="tool-icon" /> 说明/段落</button>
        <button class="tool-btn" @click="addQuestion('text')"><Type :size="14" class="tool-icon" /> 文本输入</button>
        <button class="tool-btn" @click="addQuestion('number')"><Hash :size="14" class="tool-icon" /> 数字输入</button>
        <button class="tool-btn" @click="addQuestion('date')"><Calendar :size="14" class="tool-icon" /> 日期选择</button>
        <button class="tool-btn" @click="addQuestion('radio')"><CircleDot :size="14" class="tool-icon" /> 单选题</button>
        <button class="tool-btn" @click="addQuestion('checkbox')"><CheckSquare :size="14" class="tool-icon" /> 多选题</button>
      </div>

      <h3 class="panel-title" style="margin-top: 15px"><Grid3x3 :size="14" style="vertical-align:-2px;margin-right:4px" /> 矩阵/复杂</h3>
      <div class="tool-list">
        <button class="tool-btn" @click="addQuestion('matrix-radio')"><Circle :size="14" class="tool-icon" /> 矩阵单选</button>
        <button class="tool-btn" @click="addQuestion('matrix-mixed')"><Keyboard :size="14" class="tool-icon" /> 混合矩阵(文本/数字)</button>
        <button class="tool-btn" @click="addQuestion('matrix-ffq')"><Salad :size="14" class="tool-icon" /> FFQ食物频率</button>
        <button class="tool-btn" @click="addQuestion('matrix-ffq-std')"><ClipboardList :size="14" class="tool-icon" /> 房山FFQ模版</button>
        <button class="tool-btn" @click="addQuestion('dietary-recall')"><Soup :size="14" class="tool-icon" /> 3天24h膳食</button>
        <button class="tool-btn" @click="addQuestion('dietary-recall-nutrition')"><Soup :size="14" class="tool-icon" /> 营养联动24h</button>
      </div>

      <h3 class="panel-title" style="margin-top: 15px"><Dna :size="14" style="vertical-align:-2px;margin-right:4px" /> 专用题型</h3>
      <div class="tool-list">
        <button class="tool-btn" @click="addQuestion('id-validator')"><IdCard :size="14" class="tool-icon" /> ID核验</button>
        <button class="tool-btn" @click="addQuestion('name')"><User :size="14" class="tool-icon" /> 姓名</button>
        <button class="tool-btn" @click="addQuestion('recorder')"><PenLine :size="14" class="tool-icon" /> 录入员</button>
        <button class="tool-btn" @click="addQuestion('gender')"><Users :size="14" class="tool-icon" /> 性别</button>
        <button class="tool-btn" @click="addQuestion('dob')"><Cake :size="14" class="tool-icon" /> 出生日期</button>
        <button class="tool-btn" @click="addQuestion('id-card')"><CreditCard :size="14" class="tool-icon" /> 身份证号</button>
        <button class="tool-btn" @click="addQuestion('phone')"><Smartphone :size="14" class="tool-icon" /> 手机号</button>
      </div>

      <h3 class="panel-title" style="margin-top: 15px"><Star :size="14" style="vertical-align:-2px;margin-right:4px" /> 我的模版</h3>
      <div v-if="dataStore.myTemplates.length === 0" class="empty-tpl">暂无保存的模版</div>
      <div v-else class="tpl-list">
        <div v-for="tpl in dataStore.myTemplates" :key="tpl._templateId" class="tpl-item">
          <div class="tpl-info">
            <span class="tpl-type">{{ getTypeLabel(tpl.type) }}</span>
            <span class="tpl-title">{{ tpl.title }}</span>
          </div>
          <div class="tpl-actions">
            <button class="tpl-action-btn insert" @click="insertFromTemplate(tpl._templateId)" title="插入到画布"><Plus :size="13" /></button>
            <button class="tpl-action-btn remove" @click="removeTemplate(tpl._templateId)" title="删除模版"><Trash2 :size="13" /></button>
          </div>
        </div>
      </div>

      <div class="action-group">
        <a-button type="dashed" danger block @click="clearAll"><Trash2 :size="14" style="vertical-align:-2px;margin-right:4px" />清空画布</a-button>
        <div style="height: 10px"></div>
        <a-button block @click="handleImportClick"><FolderOpen :size="14" style="vertical-align:-2px;margin-right:4px" /> 导入旧问卷</a-button>
      </div>
    </aside>

    <main class="canvas-area">
      <div class="canvas-header">
        <a-input v-model:value="surveyTitle" placeholder="问卷标题" size="large" style="font-weight: bold; width: 300px" />
        <div class="header-btns">
          <a-button type="default" size="large" @click="previewVisible = true"><Eye :size="14" style="vertical-align:-2px;margin-right:4px" /> 预览</a-button>
          
          <a-button type="default" size="large" @click="exportCodebook"><BookOpen :size="14" style="vertical-align:-2px;margin-right:4px" /> 导出变量表</a-button>
          
          <a-button type="primary" size="large" @click="prepareExport"><Save :size="14" style="vertical-align:-2px;margin-right:4px" /> 导出JSON</a-button>
        </div>
      </div>

      <div class="canvas-scroll">
        <div v-for="(item, index) in questionList" :key="item.id" 
             class="question-card-wrapper"
             :class="{ active: currentId === item.id }"
             @click="currentId = item.id">
          
          <div class="sort-handle">
            <button class="sort-btn" @click.stop="moveQuestion(index, -1)" :disabled="index === 0">↑</button>
            <input 
    class="seq-input" 
    :value="index + 1" 
    @change="e => jumpToPosition(index, e.target.value)" 
  />
            <button class="sort-btn" @click.stop="moveQuestion(index, 1)" :disabled="index === questionList.length - 1">↓</button>
          </div>

          <div class="question-card">
            <div class="q-header">
              <span class="q-type-tag">{{ getTypeLabel(item.type) }}</span>
              <span class="q-id">ID: {{ item.id }}</span>
              <button class="save-tpl-btn" @click.stop="saveQuestionAsTemplate(item)" title="存为模版"><Star :size="14" /></button>
              <button class="delete-btn" @click.stop="deleteQuestion(index)"><Trash2 :size="14" /></button>
            </div>
            
            <div class="q-preview">
              <div v-if="item.type === 'html'" v-html="item.content || '说明内容'" class="html-preview"></div>
              <div v-else>
                <div class="preview-title">
                  <span v-if="item.required" style="color: red">* </span>
                  {{ item.title }}
                </div>
                
                <div v-if="item.visibleRule?.rules?.length" class="logic-indicator">
                  <GitBranch :size="13" style="vertical-align:-2px;margin-right:3px" /> 依赖: 当满足 {{ item.visibleRule.matchType === 'AND' ? '所有' : '任一' }} 条件时显示
                </div>

                <div class="mock-content">
                  <div v-if="item.type === 'matrix-mixed'">
                    [混合矩阵: {{ item.rows?.length }}行 x {{ item.columns?.length }}列]
                  </div>
                  <div v-else-if="item.type === 'matrix-ffq'">
                    [FFQ表格: {{ item.rows?.length }}种食物]
                  </div>
                  <div v-else-if="item.type === 'dietary-recall'">
                    [3天24h膳食记录表]
                  </div>
                  <div v-else-if="item.type === 'dietary-recall-nutrition'">
                    [营养联动 24h 膳食记录表]
                  </div>
                  <div v-else>
                    {{ getPreviewText(item) }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div v-if="questionList.length === 0" class="empty-tip"><ArrowLeft :size="16" style="vertical-align:-3px;margin-right:4px" /> 请从左侧添加题目</div>
      </div>
    </main>

    <aside class="sidebar-right">
      <h3 class="panel-title"><Settings :size="14" style="vertical-align:-2px;margin-right:4px" /> 属性设置</h3>
      <div v-if="currentQuestion" class="props-form">
        
        <div class="form-item"><label>题目ID</label><a-input v-model:value="currentQuestion.id" disabled /></div>
        
        <div class="form-item" v-if="currentQuestion.type !== 'html'">
          <label>标题</label>
          <a-input v-model:value="currentQuestion.title" />
        </div>

        <div class="form-item" v-if="currentQuestion.type === 'html'">
          <label>说明内容 (HTML)</label>
          <a-textarea v-model:value="currentQuestion.content" :rows="8" />
        </div>

        <div class="form-item" v-if="currentQuestion.type !== 'html'">
           <label>验证</label>
           <a-switch v-model:checked="currentQuestion.required" checked-children="必填" un-checked-children="选填" />
        </div>

        <a-divider />

        <div class="form-item" v-if="['radio','checkbox'].includes(currentQuestion.type)">
          <label>扩展选项</label>
          <div class="option-row">
            <a-checkbox v-model:checked="currentQuestion.hasOther">增加“其他”选项</a-checkbox>
          </div>
          <div v-if="currentQuestion.hasOther" style="margin-top: 5px">
            <a-input v-model:value="currentQuestion.otherLabel" placeholder="选项标签，默认: 其他" size="small" />
          </div>
        </div>

        <div class="form-item" v-if="['radio','checkbox','matrix-radio'].includes(currentQuestion.type)">
          <label>选项列表 (一行一个)</label>
          <a-textarea :value="getArrText(currentQuestion.options)" @update:value="val => setArr(val, 'options')" :rows="5" />
        </div>

        <div class="form-item" v-if="currentQuestion.type === 'matrix-mixed'">
          <label>列定义</label>
          <div style="font-size:12px;color:#999;margin-bottom:4px">
            格式: 列名|类型|范围(可选)<br>
            例: 收缩压|number|0-300
          </div>
          <a-textarea 
            :value="getArrText(currentQuestion.columns)" 
            @update:value="val => setArr(val, 'columns')" 
            :rows="5" 
            placeholder="例如：\n收缩压|number|0-300\n舒张压|number|0-200\n备注|text" 
          />
        </div>

        <div class="form-item" v-if="currentQuestion.type.startsWith('matrix-')">
          <label>行名 (问题项)</label>
          <a-textarea :value="getArrText(currentQuestion.rows)" @update:value="val => setArr(val, 'rows')" :rows="5" placeholder="例如：\n左手\n右手" />
        </div>

        <div v-if="currentQuestion.type === 'matrix-ffq'">
          <div class="form-item">
            <label>食物列表 (名称|单位)</label>
            <a-textarea :value="getArrText(currentQuestion.rows)" @update:value="val => setArr(val, 'rows')" :rows="6" />
          </div>
          <div class="form-item">
            <label>每天食用次数上限 (阈值)</label>
            <div style="font-size:12px;color:#999;margin-bottom:4px">超过此值将无法提交</div>
             <a-input-number 
               v-model:value="currentQuestion.freqLimit" 
               placeholder="默认不限" 
               style="width: 100%" 
               :min="1"
             />
          </div>
          <div class="form-item">
            <label>摄入量范围 (g/ml)</label>
            <a-space>
              <a-input-number v-model:value="currentQuestion.min" placeholder="Min" />
              <a-input-number v-model:value="currentQuestion.max" placeholder="Max" />
            </a-space>
          </div>
        </div>

        <div v-if="['dietary-recall', 'dietary-recall-nutrition'].includes(currentQuestion.type)">
          <div class="form-item">
            <label>进食量范围 (g/ml)</label>
            <a-space>
              <a-input-number v-model:value="currentQuestion.min" placeholder="Min (默认0)" />
              <a-input-number v-model:value="currentQuestion.max" placeholder="Max (默认2000)" />
            </a-space>
          </div>
          <div v-if="currentQuestion.type === 'dietary-recall-nutrition'" class="form-item">
            <label>营养联动说明</label>
            <div style="font-size:12px;color:#999;line-height:1.7">
              该题型要求填写端在开始前加载中国食物成分表。<br>
              每项食物除原始值外，还需确认一个标准食物匹配结果。
            </div>
          </div>
          <div class="form-item">
            <label>预设时间选项 (格式: 时间|描述)</label>
            <div style="font-size:12px;color:#999;margin-bottom:4px">用于输入框下拉推荐</div>
            <a-textarea 
              :value="getArrText(currentQuestion.timeOptions)" 
              @update:value="val => setArr(val, 'timeOptions')" 
              :rows="5" 
              placeholder="例如：\n07:00|早餐\n12:00|午餐\n18:00|晚餐" 
            />
          </div>
          <div class="form-item">
            <label>预设地点选项</label>
            <a-textarea 
              :value="getArrText(currentQuestion.placeOptions)" 
              @update:value="val => setArr(val, 'placeOptions')" 
              :rows="5" 
              placeholder="例如：\n家\n食堂\n餐馆\n外卖" 
            />
          </div>
        </div>

        <div class="form-item" v-if="currentQuestion.type === 'number'">
          <label>数值范围 (必填)</label>
          <a-space>
            <a-input-number v-model:value="currentQuestion.min" placeholder="Min" style="width: 80px" />
            <a-input-number v-model:value="currentQuestion.max" placeholder="Max" style="width: 80px" />
          </a-space>
          <div style="margin-top:15px">
            <label>精度 (保留小数点后几位)</label>
            <a-input-number v-model:value="currentQuestion.precision" placeholder="0" style="width:100%" :min="0" />
            <div style="font-size: 12px; color: #999; margin-top: 4px;">
              填 0 为整数；填 2 则保留两位小数 (如 1.00)
            </div>
          </div>
        </div>

        <div class="form-item" v-if="currentQuestion.type !== 'html' && questionList.indexOf(currentQuestion) > 0">
          <label>逻辑控制</label>
          <div class="logic-preview-box">
             <div v-if="currentQuestion.visibleRule?.rules?.length">
                <span class="tag success">已设 {{ currentQuestion.visibleRule.rules.length }} 条规则</span>
             </div>
             <div v-else class="tag empty">无依赖</div>
             <a-button type="dashed" size="small" block @click="openLogicModal" style="margin-top:5px"><Settings :size="13" style="vertical-align:-2px;margin-right:3px" /> 设置显示条件</a-button>
          </div>
        </div>

      </div>
      <div v-else class="empty-props">请点击中间的题目进行编辑</div>
    </aside>

    <SurveyPreview v-model:visible="previewVisible" :survey-data="{ title: surveyTitle, elements: questionList }" />
    
    <a-modal v-model:open="logicModalVisible" title="设置显示逻辑" width="600px" @ok="saveLogic">
      <div class="logic-editor">
         <p>当 <strong>{{ currentQuestion?.title }}</strong> 满足以下：</p>
         <a-radio-group v-model:value="tempLogic.matchType" style="margin-bottom: 15px">
           <a-radio-button value="AND">满足所有条件 (AND)</a-radio-button>
           <a-radio-button value="OR">满足任一条件 (OR)</a-radio-button>
         </a-radio-group>

         <div class="rule-list">
           <div v-for="(rule, idx) in tempLogic.rules" :key="idx" class="rule-item">
             <a-select v-model:value="rule.questionId" style="width: 200px" placeholder="选择题目">
               <a-select-option v-for="q in availableQuestions" :key="q.id" :value="q.id">
                 {{ q.id }} - {{ q.title }}
               </a-select-option>
             </a-select>
             <a-select v-model:value="rule.operator" style="width: 100px">
               <a-select-option value="eq">等于</a-select-option>
               <a-select-option value="neq">不等于</a-select-option>
               <a-select-option value="gt">大于</a-select-option>
               <a-select-option value="lt">小于</a-select-option>
             </a-select>
             <a-input v-model:value="rule.value" style="width: 120px" placeholder="值" />
             <a-button type="text" danger @click="tempLogic.rules.splice(idx, 1)">×</a-button>
           </div>
         </div>
         <a-button type="dashed" block @click="tempLogic.rules.push({ operator: 'eq', value: '' })">+ 添加条件</a-button>
      </div>
    </a-modal>

    <a-modal v-model:open="pwdModal.open" :title="pwdModal.mode === 'export' ? '设置编辑密码' : '验证编辑密码'" @ok="handlePwdConfirm">
      <div style="padding: 20px 0">
        <p v-if="pwdModal.mode === 'export'">为了防止问卷结构被误修改，您可以设置一个密码。<br><span style="color:#999; font-size:12px">（留空则不设置密码）</span></p>
        <p v-else>该问卷文件受密码保护，请输入密码以继续编辑。</p>
        <a-input-password v-model:value="pwdModal.password" placeholder="请输入密码" size="large" @pressEnter="handlePwdConfirm" />
      </div>
    </a-modal>

  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { message } from 'ant-design-vue'
import { 
  Puzzle, FileText, Type, Hash, Calendar, CircleDot, CheckSquare,
  Grid3x3, Circle, Keyboard, Salad, ClipboardList, Soup,
  Dna, IdCard, User, PenLine, Users, Cake, CreditCard, Smartphone,
  Trash2, FolderOpen, Eye, BookOpen, Save, Settings, GitBranch, ArrowLeft,
  Star, Plus
} from 'lucide-vue-next'
import SurveyPreview from './SurveyPreview.vue'
import { useDataStore } from '../../stores/useDataStore'

const dataStore = useDataStore()
const surveyTitle = ref('请输入问卷名')
const questionList = ref([])
const currentId = ref(null)
const previewVisible = ref(false)
const logicModalVisible = ref(false)
const tempLogic = ref({ matchType: 'AND', rules: [] })
const pwdModal = ref({ open: false, password: '', mode: 'export', pendingData: null })

const currentQuestion = computed(() => questionList.value.find(q => q.id === currentId.value))
const availableQuestions = computed(() => {
  if (!currentQuestion.value) return []
  const idx = questionList.value.indexOf(currentQuestion.value)
  return questionList.value.slice(0, idx).filter(q => q.type !== 'html')
})

const hasSingletonQuestion = (type) => {
  if (type === 'id-validator') {
    return questionList.value.some(item => item.type === 'id-validator' || item.id === 'Record_ID')
  }

  if (type === 'recorder') {
    return questionList.value.some(item => item.id === 'recorder')
  }

  return false
}

const generateId = (type) => {
  const existingIds = new Set(questionList.value.map(q => q.id))
  let id
  do {
    id = `${type}_${Math.random().toString(36).substr(2, 6)}`
  } while (existingIds.has(id))
  return id
}
const jumpToPosition = (oldIndex, newSeq) => {
  const targetIndex = Number(newSeq) - 1
  const maxIndex = questionList.value.length - 1
  
  let finalIndex = targetIndex
  if (finalIndex < 0) {
    finalIndex = 0
  }
  if (finalIndex > maxIndex) {
    finalIndex = maxIndex
  }
  
  if (finalIndex === oldIndex || isNaN(finalIndex)) {
    return
  }
  
  const item = questionList.value.splice(oldIndex, 1)[0]
  questionList.value.splice(finalIndex, 0, item)
}
const addQuestion = (type) => {
  if (hasSingletonQuestion(type)) {
    const label = type === 'id-validator' ? 'ID核验' : '录入员'
    message.warning(`问卷中只能存在一个${label}题目`)
    return
  }

  const q = {
    id: generateId(type.replace('-std', '')), // 去掉后缀生成ID
    type: type, // 稍后修正
    title: '新题目', 
    required: true,
    visibleRule: { matchType: 'AND', rules: [] }
  }
  
  const titleMap = {
    'name': '姓名', 'gender': '性别', 'dob': '出生日期', 
    'id-card': '身份证号', 'phone': '手机号码', 'id-validator': '受访者编号',
    'matrix-ffq': '食物频率调查表', 'matrix-mixed': '体检数据录入',
    'dietary-recall': '膳食调查', 'dietary-recall-nutrition': '膳食调查（营养联动）'
  }
  if (titleMap[type]) q.title = titleMap[type]

  // 录入员字段后面会被填写端当作固定元数据使用，
  // 所以这里直接统一成固定 id，避免导出和恢复时对不上。
  if (type === 'recorder') {
    q.type = 'text' // 填写端按普通文本框处理
    q.id = 'recorder' // 固定 id，导出和恢复时好对齐
    q.title = '录入员姓名'
    q.required = true // 默认必填
  }

  // Record_ID 会参与名单核验、重复检查和导出主键，
  // 这里强制统一命名，避免问卷设计端和填写端出现字段漂移。
  if (type === 'id-validator') {
    q.id = 'Record_ID'
    q.title = '受访者编号'
  }

  if (type === 'matrix-ffq-std') {
    q.type = 'matrix-ffq' // 填写端只识别 matrix-ffq，这里保留统一类型
    q.title = '过去12个月膳食调查'
    q.freqLimit = 10
    q.min = 0
    q.max = 2000
    
    // 1. 设置频率选项 (对应表头)
    q.options = ['每天', '4-6次/周', '1-3次/周', '1-3次/月', '不吃/极少']

    // 2. 设置23项食物及单位 (格式: 名称|单位)
    // 根据你上传的图片 Q12400 - Q12422 整理
    q.rows = [
      '精制谷物 (米饭、面条、馒头等)|g',
      '油炸食品 (油条、油饼等)|g',
      '全谷物 (燕麦、小米、荞麦、薏米等)|g',
      '薯类 (土豆、红薯、山药、芋头等)|g',
      '大豆及豆制品 (豆腐、腐竹等)|g',
      '杂豆 (红豆、绿豆、芸豆、花豆等)|g',
      '新鲜蔬菜 (菠菜、番茄、洋葱等)|g',
      '腌制蔬菜 (咸菜、酱菜、泡菜等)|g',
      '水果 (新鲜水果)|g',
      '坚果种子 (核桃、瓜子、花生、板栗等)|g',
      '红肉 (牛猪羊)|g',
      '加工肉 (香肠、腊肠、热狗等)|g',
      '禽肉及禽制品 (鸡肉、鸭肉、鹅肉等)|g',
      '动物内脏 (猪肺、鸡心等)|g',
      '蛋 (鸡蛋、鸭蛋等)|g',
      '纯牛奶|ml',         // 注意单位是 ml
      '中老年奶粉|g',
      '酸奶|ml',           // 注意单位是 ml
      '水产品 (鱼、贝、蟹、虾等)|g',
      '小吃零食 (炸鸡、糖果、饼干、糕点等)|g',
      '含糖饮料 (碳酸饮料、果汁等)|ml', // 注意单位是 ml
      '茶 (茶叶)|g',
      '辣椒 (辣酱、干辣椒、鲜辣椒等)|g'
    ]
  }

  if (type === 'html') { q.content = '<h3>说明</h3>'; delete q.required }
  if (type === 'radio' || type === 'checkbox') { q.options = ['选项1', '选项2']; q.hasOther = false; q.otherLabel = '其他' }
  if (type === 'gender') { q.options = ['男', '女'] }
  if (type === 'number') { q.min = 0; q.max = 100; q.precision = 0 }

  if (type.startsWith('matrix-') && type !== 'matrix-ffq-std') {
    q.rows = ['行1', '行2']
    if (type === 'matrix-radio') q.options = ['是', '否']
    if (type === 'matrix-mixed') q.columns = ['收缩压|number|0-300', '舒张压|number|0-200', '备注|text']
    if (type === 'matrix-ffq') {
      q.rows = ['大米|碗', '猪肉|g']; q.options = ['每天', '每周', '每月', '从不']; 
      q.min = 0; q.max = 1000
    }
  }

  if (['dietary-recall', 'dietary-recall-nutrition'].includes(type)) {
    q.timeOptions = ['07:00|早餐', '12:00|午餐', '18:00|晚餐']
    q.placeOptions = ['家', '食堂', '餐馆']
    q.min = 0; q.max = 2000
  }

  questionList.value.push(q)
  currentId.value = q.id
}

const moveQuestion = (index, direction) => {
  const newIndex = index + direction
  if (newIndex < 0 || newIndex >= questionList.value.length) return
  const list = questionList.value
  const [item] = list.splice(index, 1)
  list.splice(newIndex, 0, item)
}

const deleteQuestion = (idx) => { if (confirm('删除此题？')) questionList.value.splice(idx, 1) }
const clearAll = () => { if(confirm('清空所有？')) questionList.value = [] }
const getArrText = (arr) => arr ? arr.join('\n') : ''
const setArr = (text, field) => { currentQuestion.value[field] = text.split('\n').filter(t => t.trim()) }

const getTypeLabel = (type) => {
  const map = { 
    'matrix-ffq': 'FFQ频率', 'matrix-mixed': '混合矩阵', 'id-validator': 'ID核验', 
    'radio': '单选', 'checkbox': '多选', 'number': '数字',
    'dietary-recall': '膳食', 'dietary-recall-nutrition': '膳食+营养'
  }
  return map[type] || type
}

const getPreviewText = (item) => {
  if (item.type === 'matrix-mixed') return `[混合矩阵: ${item.columns?.length}列]`
  if (item.type === 'matrix-ffq') return '[FFQ表格]'
  if (item.type === 'dietary-recall-nutrition') return '[营养联动膳食表]'
  if (['radio', 'checkbox', 'gender'].includes(item.type)) return `选项: ${item.options?.join('/')}`
  return '[输入控件]'
}

const openLogicModal = () => {
  const existing = currentQuestion.value.visibleRule || { matchType: 'AND', rules: [] }
  tempLogic.value = JSON.parse(JSON.stringify(existing))
  logicModalVisible.value = true
}
const saveLogic = () => {
  const valid = tempLogic.value.rules.filter(r => r.questionId && r.value !== '')
  currentQuestion.value.visibleRule = { matchType: tempLogic.value.matchType, rules: valid }
  logicModalVisible.value = false
  message.success('逻辑已保存')
}

const prepareExport = () => { pwdModal.value = { open: true, password: '', mode: 'export', pendingData: null } }
const handleImportClick = async () => {
  // 桌面端优先走 Electron 对话框，文件路径和编码处理会更稳定，
  // 也能和填写端保持一致的导入行为。
  if (window.electronAPI?.readFile) {
    try {
      const result = await window.electronAPI.readFile([{ name: 'JSON Survey', extensions: ['json'] }])
      if (!result.canceled) {
        const json = JSON.parse(result.content)
        if (json.meta && json.meta.password) {
          pwdModal.value = { open: true, password: '', mode: 'import', pendingData: json }
        } else {
          loadSurveyData(json)
        }
      }
    } catch (err) {
      message.error('文件格式错误')
    }
  } else {
    // 浏览器环境保留一个轻量回退，方便单独调试设计器。
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = (e) => {
      const file = e.target.files[0]
      if (!file) return
      const r = new FileReader()
      r.onload = ev => {
        try {
          const json = JSON.parse(ev.target.result)
          if (json.meta && json.meta.password) {
            pwdModal.value = { open: true, password: '', mode: 'import', pendingData: json }
          } else {
            loadSurveyData(json)
          }
        } catch (err) { message.error('文件格式错误') }
      }
      r.readAsText(file)
    }
    input.click()
  }
}

const handlePwdConfirm = () => {
  if (pwdModal.value.mode === 'export') {
    doExport(pwdModal.value.password)
    pwdModal.value.open = false
  } else {
    const correctPwd = pwdModal.value.pendingData.meta.password
    if (pwdModal.value.password === correctPwd) {
      loadSurveyData(pwdModal.value.pendingData)
      pwdModal.value.open = false
      message.success('导入成功')
    } else {
      message.error('密码错误')
    }
  }
}

// Codebook 直接从当前画布生成，主要给后续数据清洗和变量核对用。
const exportCodebook = () => {
  if (questionList.value.length === 0) return message.warning('问卷为空')
  dataStore.downloadCodebook(questionList.value)
}

// 问卷结构最终还是以 JSON 作为交付件，密码也跟着结构文件一起走。
const doExport = (password) => {
  const data = { title: surveyTitle.value, elements: questionList.value, meta: { password: password || '', createTime: new Date().toISOString() } }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `survey_${Date.now()}.json`
  link.click()
  message.success('问卷 JSON 已导出')
}

// 模版只保存题目结构，不碰当前问卷上下文，避免把局部复用做成整卷复制。
const saveQuestionAsTemplate = (question) => {
  const result = dataStore.saveAsTemplate(question)
  if (!result?.success) {
    message.warning(result?.msg || '保存模板失败')
    return
  }
  message.success(`已保存「${question.title}」为模版`)
}

const insertFromTemplate = (templateId) => {
  const clone = dataStore.getTemplateClone(templateId)
  if (!clone) return

  if ((clone.type === 'id-validator' || clone.id === 'Record_ID') && hasSingletonQuestion('id-validator')) {
    message.warning('问卷中已经存在 ID核验 题目，不能重复插入')
    return
  }

  if (clone.id === 'recorder' && hasSingletonQuestion('recorder')) {
    message.warning('问卷中已经存在 录入员 题目，不能重复插入')
    return
  }

  questionList.value.push(clone)
  currentId.value = clone.id
  message.success(`已插入模版题目（新ID: ${clone.id}）`)
}

const removeTemplate = (templateId) => {
  if (confirm('确定删除此模版？')) {
    dataStore.deleteTemplate(templateId)
    message.info('模版已删除')
  }
}

const loadSurveyData = (json) => {
  const importedQuestions = Array.isArray(json) ? json : (json.elements || [])
  const normalizedQuestions = importedQuestions.map(question => {
    const clone = JSON.parse(JSON.stringify(question))

    if (clone.type === 'id-validator') {
      clone.id = 'Record_ID'
      clone.title = clone.title || '受访者编号'
    }

    if (clone.id === 'recorder') {
      clone.type = 'text'
      clone.required = true
      clone.title = clone.title || '录入员姓名'
    }

    return clone
  })

  const singletonCounts = normalizedQuestions.reduce((acc, item) => {
    if (item.type === 'id-validator' || item.id === 'Record_ID') acc.idValidator += 1
    if (item.id === 'recorder') acc.recorder += 1
    return acc
  }, { idValidator: 0, recorder: 0 })

  if (singletonCounts.idValidator > 1 || singletonCounts.recorder > 1) {
    message.warning('导入问卷包含重复的 ID核验 或 录入员 字段，请检查后再使用')
  }

  surveyTitle.value = json.title || '导入问卷'
  questionList.value = normalizedQuestions
  currentId.value = normalizedQuestions[0]?.id || null
}
</script>

<style scoped>
.designer-layout { display: flex; height: calc(100vh - 80px); background: #f5f5f5; border-top: 1px solid #ddd; }
.sidebar-left, .sidebar-right { width: 280px; background: white; padding: 15px; display: flex; flex-direction: column; overflow-y: auto; }
.sidebar-left { border-right: 1px solid #eee; } .sidebar-right { border-left: 1px solid #eee; }
.panel-title { font-size: 13px; font-weight: bold; color: #888; margin: 15px 0 8px 0; border-bottom: 1px solid #eee; padding-bottom: 5px; }
.tool-list { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.tool-btn { width: 100%; padding: 6px; font-size: 12px; border: 1px solid #eee; background: white; border-radius: 4px; cursor: pointer; text-align: left; }
.tool-btn:hover { border-color: #1890ff; color: #1890ff; background: #f0faff; }
.tool-btn.highlight { border-left: 3px solid #1890ff; font-weight: bold; background: #e6f7ff; }

.canvas-area { flex: 1; display: flex; flex-direction: column; padding: 20px; }
.canvas-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
.canvas-scroll { flex: 1; overflow-y: auto; background: white; padding: 30px; border-radius: 8px; box-shadow: inset 0 0 10px rgba(0,0,0,0.02); }

.question-card-wrapper { display: flex; margin-bottom: 15px; align-items: stretch; }
.sort-handle { width: 30px; display: flex; flex-direction: column; align-items: center; justify-content: center; margin-right: 10px; background: #fafafa; border-radius: 4px; border: 1px solid #eee; }
.sort-btn { border: none; background: transparent; cursor: pointer; color: #999; padding: 5px; }
.sort-btn:disabled { color: #eee; cursor: not-allowed; }
.seq-num { font-size: 12px; font-weight: bold; color: #ccc; margin: 5px 0; }
.seq-input {
  width: 32px;
  text-align: center;
  font-size: 12px;
  font-weight: bold;
  color: #1890ff;
  border: 1px solid #eee;
  border-radius: 4px;
  margin: 5px 0;
  padding: 2px 0;
  background: #fff;
  transition: all 0.3s;
}
.seq-input:focus {
  outline: none;
  border-color: #1890ff;
  box-shadow: 0 0 4px rgba(24,144,255,0.2);
}
.question-card { flex: 1; border: 1px solid #eee; padding: 15px; border-radius: 6px; background: #fff; cursor: pointer; position: relative; }
.question-card-wrapper.active .question-card { border-color: #1890ff; background: #f0faff; box-shadow: 0 2px 8px rgba(24,144,255,0.1); }
.q-header { display: flex; justify-content: space-between; font-size: 12px; color: #999; margin-bottom: 8px; border-bottom: 1px dashed #eee; padding-bottom: 5px; }
.preview-title { font-weight: bold; font-size: 15px; margin-bottom: 8px; }
.html-preview { background: #f9f9f9; padding: 10px; border-radius: 4px; font-size: 13px; color: #666; }
.mock-content { color: #bbb; font-size: 13px; font-style: italic; }
.logic-indicator { background: #fffbe6; border: 1px solid #ffe58f; padding: 5px; border-radius: 4px; font-size: 12px; color: #faad14; margin-bottom: 8px; }
.form-item { margin-bottom: 15px; } .form-item label { display: block; font-size: 12px; color: #666; margin-bottom: 5px; }
.logic-preview-box { background: #f9f9f9; padding: 10px; border-radius: 4px; border: 1px solid #eee; text-align: center; }
.tag.success { color: #52c41a; background: #f6ffed; border: 1px solid #b7eb8f; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
.tag.empty { color: #ccc; font-size: 12px; }
.rule-list { background: #fafafa; padding: 10px; border-radius: 4px; border: 1px solid #eee; max-height: 250px; overflow-y: auto; margin-bottom: 10px; }
.rule-item { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }

/* 模版库样式 */
.empty-tpl { font-size: 12px; color: #ccc; text-align: center; padding: 10px; }
.tpl-list { max-height: 200px; overflow-y: auto; }
.tpl-item { display: flex; justify-content: space-between; align-items: center; padding: 5px 6px; border: 1px solid #f0f0f0; border-radius: 4px; margin-bottom: 4px; background: #fafafa; transition: border-color 0.2s; }
.tpl-item:hover { border-color: #1890ff; }
.tpl-info { flex: 1; min-width: 0; }
.tpl-type { font-size: 10px; color: #999; background: #f0f0f0; padding: 1px 5px; border-radius: 3px; margin-right: 6px; }
.tpl-title { font-size: 12px; color: #333; }
.tpl-actions { display: flex; gap: 4px; }
.tpl-action-btn { border: none; background: transparent; cursor: pointer; padding: 2px; border-radius: 3px; color: #999; transition: all 0.2s; }
.tpl-action-btn.insert:hover { color: #1890ff; background: #e6f7ff; }
.tpl-action-btn.remove:hover { color: #ff4d4f; background: #fff2f0; }

/* 存为模版按钮 */
.save-tpl-btn { border: none; background: transparent; cursor: pointer; color: #ccc; margin-right: 4px; padding: 2px; transition: all 0.2s; }
.save-tpl-btn:hover { color: #faad14; transform: scale(1.2); }
</style>
