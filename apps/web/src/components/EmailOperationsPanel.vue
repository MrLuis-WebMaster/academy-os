<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import {Mail,RefreshCw} from 'lucide-vue-next';
import {UiCard,UiButton,UiAlert} from '@academy-os/ui';
import {apiJson,workspacePath} from '../shared/api-client';
type State='QUEUED'|'SENT'|'SKIPPED'|'FAILED';
type Delivery={id:string;kind:string;state:State;feedback:string|null;attempts:number;errorCode:string|null;createdAt:string;finishedAt:string|null;nextAttemptAt:string};
type Overview={summary:Record<State|'total',number>;rows:Delivery[];nextCursor:string|null;summarySince:string;historySince:string};
const props=defineProps<{workspaceId:string}>();
const data=ref<Overview|null>(null),filter=ref<State|''>(''),loading=ref(false),error=ref('');
let generation=0;
const states:Record<State,string>={QUEUED:'En cola',SENT:'Aceptados por proveedor',SKIPPED:'Omitidos',FAILED:'Fallidos'};
const feedbackLabels:Record<string,string>={DELIVERY_DELAYED:'Entrega retrasada',DELIVERED:'Aceptado por servidor destinatario',FAILED:'Fallo de entrega',SUPPRESSED:'Suprimido por proveedor',BOUNCED:'Rebote',COMPLAINED:'Queja de spam'};
const kinds:Record<string,string>={COURSE_ENROLLED:'Inscripción',BOOKING_CONFIRMED:'Reserva',SESSION_CANCELLED:'Cancelación',SESSION_RESCHEDULED:'Reprogramación',CLASS_REMINDER:'Recordatorio'};
const metrics=computed(()=>data.value?Object.entries(states).map(([state,label])=>({label,count:data.value!.summary[state as State]})):[]);
const date=(value:string)=>new Date(value).toLocaleString('es-CO');
async function load(append=false){
 if(append&&(!data.value?.nextCursor||loading.value))return;
 const w=props.workspaceId,n=++generation,cursor=append?data.value?.nextCursor:null,state=filter.value;
 loading.value=true;error.value='';if(!append)data.value=null;
 try{
  const query=new URLSearchParams();if(state)query.set('state',state);if(cursor)query.set('after',cursor);
  const result=await apiJson<Overview>(workspacePath(w,'/notifications/email-operations')+'?'+query.toString());
  if(n===generation&&w===props.workspaceId&&state===filter.value)data.value={...result,rows:append?[...(data.value?.rows??[]),...result.rows]:result.rows};
 }catch(e){if(n===generation)error.value=e instanceof Error?e.message:'No se pudo consultar el historial.';}
 finally{if(n===generation)loading.value=false;}
}
watch(()=>props.workspaceId,()=>{if(filter.value)filter.value='';else void load();});
watch(filter,()=>void load());onMounted(()=>void load());
</script>
<template>
 <UiCard class="mt-6">
  <template #header><div class="flex items-center gap-3"><Mail :size="22" class="text-brand"/><div><h2 class="text-lg font-extrabold">Entregas de correo</h2><p class="text-xs text-muted">Supervisión de avisos académicos de esta academia.</p></div></div></template>
  <UiAlert tone="warning">Los estados del proveedor aparecen cuando llega un evento firmado. Entregado al servidor destinatario no garantiza bandeja de entrada. No se muestran direcciones, nombres de alumnos ni contenido de correos. Este panel no realiza reenvíos.</UiAlert>
  <div v-if="data" class="grid grid-cols-2 gap-3 lg:grid-cols-4"><div v-for="metric in metrics" :key="metric.label" class="rounded-xl border border-outline p-3"><p class="text-xs text-muted">{{metric.label}}</p><p class="text-xl font-extrabold">{{metric.count}}</p></div></div>
  <p v-if="data" class="text-xs text-muted">Últimos 7 días por fecha de entrada a la cola. Total: {{data.summary.total}}. No incluye avisos internos sin registro de envío.</p>
  <div class="flex flex-wrap items-end gap-2"><label class="text-xs font-semibold">Estado del historial (30 días)<select v-model="filter" class="mt-1 block rounded-lg border border-outline bg-surface p-2"><option value="">Todos</option><option v-for="(label,state) in states" :key="state" :value="state">{{label}}</option></select></label><UiButton size="sm" variant="secondary" :disabled="loading" @click="load()"><RefreshCw :size="14"/> Actualizar</UiButton></div>
  <p v-if="loading" role="status" class="text-xs text-muted">Consultando entregas…</p>
  <p v-else-if="data&&!data.rows.length" class="text-xs text-muted">Sin registros para el filtro seleccionado.</p>
  <article v-for="row in data?.rows??[]" :key="row.id" class="rounded-xl border border-outline p-3 space-y-1"><div class="flex flex-wrap justify-between gap-2"><p class="text-sm font-bold">{{kinds[row.kind]||'Aviso académico'}}</p><p class="text-xs font-semibold">{{states[row.state]}}</p></div><p class="text-xs text-muted">{{date(row.createdAt)}} · {{row.attempts}} intentos</p><p v-if="row.state==='QUEUED'" class="text-xs text-muted">Próximo intento: {{date(row.nextAttemptAt)}}</p><p v-if="row.state==='SENT'" class="text-xs font-semibold">Entrega: {{row.feedback?feedbackLabels[row.feedback]||'Estado desconocido':'Sin confirmación del proveedor'}}</p><p v-if="row.finishedAt" class="text-xs text-muted">Finalizado: {{date(row.finishedAt)}}</p><p v-if="row.errorCode" class="break-all text-xs text-muted">Código: {{row.errorCode}}</p></article>
  <UiButton v-if="data?.nextCursor" size="sm" variant="secondary" :disabled="loading" @click="load(true)">Cargar más</UiButton>
  <UiAlert v-if="error" tone="danger">{{error}}</UiAlert>
 </UiCard>
</template>
