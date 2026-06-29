<template>
  <div class="app-container">
    <header class="app-header">
     <div class="logo" @dblclick="handleLogoClick" title="双击Logo切换模式" 
       :style="{ cursor: isRunningSurvey ? 'not-allowed' : 'pointer', userSelect: 'none', opacity: isRunningSurvey ? 0.5 : 1 }">
      <Dna class="logo-icon animated-icon" :size="22" /> HealthSurvey
      <span v-if="currentMode === 'designer'" class="mode-tag">设计模式</span>
     </div>

     <div class="header-actions">
       <a-button v-if="isRunningSurvey" type="dashed" danger @click="exitSurvey"><LogOut :size="14" style="margin-right:4px;vertical-align:-2px" />退出填写</a-button>
    
       <a-button v-if="currentMode === 'designer'" type="primary" ghost size="small" @click="handleExitDesigner">
       <ArrowLeft :size="14" style="margin-right:4px;vertical-align:-2px" />返回填写端
       </a-button>
     </div>
    </header>

    <main class="app-content">
      <Designer v-if="currentMode === 'designer'" />
      <div v-else class="runner-wrapper">
        <SessionSetup v-if="!isRunningSurvey" @start-session="handleStartSurvey" />
        <SurveyForm v-else :survey-json="currentSurveyJson" :key="surveyKey" />
      </div>
    </main>
    
    <footer class="app-footer">
      <span v-if="dataStore.isIdListLoaded"><CheckCircle :size="13" style="margin-right:4px;vertical-align:-2px;color:#52c41a" /> 已挂载名单: {{ dataStore.currentFileName }}</span>
      <span v-else><AlertTriangle :size="13" style="margin-right:4px;vertical-align:-2px;color:#faad14" /> 未挂载名单</span>
      <span class="footer-version">v{{ APP_VERSION }}</span>
    </footer>
  </div>
</template>

<script setup>
import { ref, nextTick } from 'vue'
import { message } from 'ant-design-vue'
import { Dna, LogOut, ArrowLeft, CheckCircle, AlertTriangle } from 'lucide-vue-next'
import { useDataStore } from './stores/useDataStore'
import Designer from './components/Designer/Editor.vue'
import SessionSetup from './components/Runner/SessionSetup.vue'
import SurveyForm from './components/Runner/SurveyForm.vue'
import { APP_VERSION } from './constants/appMeta'

const dataStore = useDataStore()
const currentMode = ref('runner')
const isRunningSurvey = ref(false)
const currentSurveyJson = ref(null)
const surveyKey = ref(0) // 用于强制刷新组件

// 注意：设计模式里的改动只在导出 JSON 后才真正落盘，
// 这里多做一次确认，主要是防止误触切回填写端。
const handleExitDesigner = () => {
  if (confirm('⚠️ 确定要退出设计模式吗？\n\n请确认您已点击 [导出JSON] 保存了刚才的修改。\n未保存的变动将会丢失！')) {
    currentMode.value = 'runner'
  }
}

// 双击 Logo 才切模式，目的是把管理员操作和普通录入动作隔开。
const handleLogoClick = () => {
  if (isRunningSurvey.value) return message.warning('请先退出当前录入')
  
  if (currentMode.value === 'runner') {
    // 设计模式入口故意放得深一点，避免现场录入时误入。
    if (confirm('⚠️ 管理员操作\n\n是否进入【问卷设计模式】？')) {
      currentMode.value = 'designer'
      message.success('已进入设计模式')
    }
  } else {
    // 退出时仍然走统一确认，避免把未导出的修改丢掉。
    handleExitDesigner()
  }
}

const handleStartSurvey = (jsonContent) => {
  currentSurveyJson.value = jsonContent
  surveyKey.value++ // 强制刷新
  isRunningSurvey.value = true
}

const exitSurvey = async () => {
  // 会话里已经有记录时，退出意味着直接放弃本轮内存数据，
  // 这里必须把风险说明白，避免以为数据已经自动入库。
  if (dataStore.sessionRecords.length > 0) {
    const confirmMsg = `⚠️ 警告：检测到当前已录入 ${dataStore.sessionRecords.length} 份数据。\n\n退出将【永久清空】内存中的这些记录！\n请确认是否已执行“导出主数据”？\n\n点击“确定”将清空并退出。`
    if (!confirm(confirmMsg)) {
      return; // 用户取消
    }
  } 
  // 即使还没提交成功，也可能已经填了半份草稿，
  // 所以 0 条记录时仍然要确认一次，防止手滑退出。
  else {
    if (!confirm('⚠️ 确定要结束当前的录入工作吗？\n\n注意：正在填写的页面内容将会丢失。')) {
      return; // 用户取消
    }
  }

  // 这里的退出按“正常收尾”处理：既清空内存，也清掉恢复文件。
  dataStore.clearSession(); 
  
  // 只有用户明确正常退出时才删恢复文件；
  // 如果是异常关闭，保留它可以让下次启动继续回放现场。
  try {
    await window.electronAPI.clearRecoveryData();
  } catch (e) {
    console.error('清除临时文件失败', e);
  }
  
  isRunningSurvey.value = false;
  await nextTick();
  currentSurveyJson.value = null;
  message.info('已安全退出，临时缓存已清空');
};



</script>

<style scoped>
.app-container { height: 100vh; display: flex; flex-direction: column; background: #f0f2f5; overflow: hidden; }
.app-header { height: 60px; background: #fff; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 2px 8px rgba(0,0,0,0.1); z-index: 10; flex-shrink: 0; }
.logo { font-size: 20px; font-weight: bold; color: #1890ff; transition: all 0.3s; display: flex; align-items: center; gap: 6px; }
.logo-icon { display: inline-block; }
.mode-tag { font-size: 12px; background: #faad14; color: white; padding: 2px 6px; border-radius: 4px; margin-left: 10px; }

/* Lucide animated icon */
@keyframes icon-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.15); }
}
.animated-icon {
  animation: icon-pulse 2s ease-in-out infinite;
}

/* 这里不再额外加 padding，避免子容器高度计算被撑坏。 */
.app-content { flex: 1; display: flex; flex-direction: column; overflow: hidden; position: relative; }
.runner-wrapper { flex: 1; height: 100%; display: flex; flex-direction: column; overflow: hidden; }

.app-footer { height: 30px; background: #001529; color: #fff; font-size: 12px; display: flex; align-items: center; padding: 0 20px; flex-shrink: 0; white-space: nowrap; overflow: hidden; gap: 12px; }
.footer-version { margin-left: auto; color: rgba(255,255,255,0.7); }
</style>
