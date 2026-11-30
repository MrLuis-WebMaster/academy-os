<script setup lang="ts">
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue';
import {BookOpenCheck,ChevronLeft,ChevronRight,Layers3,RotateCcw,CheckCircle2} from 'lucide-vue-next';
import {UiAlert,UiButton,UiCard} from '@academy-os/ui';
import {apiJson,workspacePath} from '../shared/api-client';
import {studyOverview} from '../shared/flashcard-study';
type Card={front:string;back:string};
type Flash={cards:Card[]};
type Micro={summary:string;steps:Array<{heading:string;body:string}>;reviewPrompt?:string};
type Asset={
 id:string;kind:'FLASHCARDS'|'MICROLESSON';title:string;content:Flash|Micro;
 publishedAt:string;reflection:{sessionId:string;status:string;session:{title:string;courseId:string|null}};
};
const props=defineProps<{workspaceId:string}>();
const assets=ref<Asset[]>([]),loading=ref(true),error=ref('');
const positions=ref<Record<string,number>>({});
const flips=ref<Record<string,boolean>>({});
type Review={assetId:string;cardIndex:number;stage:number;dueAt:string;reviewedAt:string;revision:number;lastRating:'known'|'review'};
const reviews=ref<Record<string,Review>>({}),reviewError=ref(''),reviewReady=ref(false),saving=ref(false),clock=ref(Date.now());
const keys=new Map<string,string>();
let timer:ReturnType<typeof setInterval>|undefined;
let loadVersion=0;
function cards(item:Asset){return (item.content as Flash).cards;}
const study=computed(()=>studyOverview(assets.value.filter(a=>a.kind==='FLASHCARDS').map(a=>({id:a.id,cardCount:cards(a).length})),reviews.value,clock.value));
const deckElements=new Map<string,HTMLElement>();
function bindDeck(id:string,el:unknown){if(el instanceof HTMLElement)deckElements.set(id,el);else deckElements.delete(id);}
async function startStudy(){
 const target=study.value.firstDue;if(!target||!reviewReady.value||saving.value)return;
 positions.value[target.assetId]=target.cardIndex;flips.value[target.assetId]=false;
 await nextTick();
 const deck=deckElements.get(target.assetId);
 deck?.scrollIntoView({block:'nearest'});deck?.querySelector<HTMLButtonElement>('[data-study-card]')?.focus({preventScroll:true});
}
function micro(item:Asset){return item.content as Micro;}
function position(item:Asset){return positions.value[item.id]??0;}
function ratingKey(item:Asset){return item.id+':'+position(item);}
function countKnown(item:Asset){
 return cards(item).filter((_,i)=>reviews.value[item.id+':'+i]?.lastRating==='known').length;
}
function next(item:Asset,delta:number){
 positions.value[item.id]=Math.max(0,Math.min(cards(item).length-1,position(item)+delta));
 flips.value[item.id]=false;
}
function isDue(item:Asset,index=position(item)){
 const review=reviews.value[item.id+':'+index];
 return !review||new Date(review.dueAt).getTime()<=clock.value;
}
function dueCount(item:Asset){return cards(item).filter((_,i)=>isDue(item,i)).length;}
function nextDue(item:Asset){
 const index=cards(item).findIndex((_,i)=>isDue(item,i));
 if(index>=0){positions.value[item.id]=index;flips.value[item.id]=false;}
}
function dueDate(item:Asset){const value=reviews.value[ratingKey(item)]?.dueAt;return value?new Date(value).toLocaleString('es-CO'):'Ahora';}
async function mark(item:Asset,rating:'known'|'review'){
 if(!reviewReady.value||saving.value||!flips.value[item.id]||!isDue(item))return;
 const w=props.workspaceId,n=loadVersion,key=ratingKey(item),cardIndex=position(item),expectedRevision=reviews.value[key]?.revision??0;
 const stable=w+':'+key+':'+expectedRevision+':'+rating;
 const requestId=keys.get(stable)??crypto.randomUUID();keys.set(stable,requestId);
 saving.value=true;reviewError.value='';
 try{
  const result=await apiJson<Review>(workspacePath(w,'/flashcard-reviews/'+encodeURIComponent(item.id)),'POST',{cardIndex,rating,expectedRevision,requestId});
  keys.delete(stable);
  if(w!==props.workspaceId||n!==loadVersion)return;
  reviews.value[key]=result;clock.value=Date.now();flips.value[item.id]=false;nextDue(item);
 }catch(e){if(w===props.workspaceId&&n===loadVersion)reviewError.value=e instanceof Error?e.message:'No se pudo guardar el repaso.';}
 finally{saving.value=false;}
}
function reset(item:Asset){positions.value[item.id]=0;flips.value[item.id]=false;}
async function load(){
 const workspace=props.workspaceId,n=++loadVersion;
 loading.value=true;error.value='';reviewError.value='';reviewReady.value=false;assets.value=[];reviews.value={};
 try{
  const items=await apiJson<Asset[]>(workspacePath(workspace,'/learning-assets/student'));
  if(workspace!==props.workspaceId||n!==loadVersion)return;
  assets.value=items;
  try{
   const rows=await apiJson<Review[]>(workspacePath(workspace,'/flashcard-reviews'));
   if(workspace!==props.workspaceId||n!==loadVersion)return;
   reviews.value=Object.fromEntries(rows.map(row=>[row.assetId+':'+row.cardIndex,row]));clock.value=Date.now();reviewReady.value=true;
   for(const item of items)if(item.kind==='FLASHCARDS')nextDue(item);
  }catch(e){if(workspace===props.workspaceId&&n===loadVersion)reviewError.value=e instanceof Error?e.message:'No se pudo cargar el progreso de repaso.';}
 }catch(e){
  if(workspace===props.workspaceId&&n===loadVersion)
   error.value=e instanceof Error?e.message:'No se pudieron abrir los recursos de repaso.';
 }finally{if(n===loadVersion)loading.value=false;}
}
watch(()=>props.workspaceId,()=>{
 ++loadVersion;deckElements.clear();positions.value={};flips.value={};reviews.value={};reviewReady.value=false;void load();
});
onMounted(()=>{void load();timer=setInterval(()=>{clock.value=Date.now();},30000);});
onUnmounted(()=>{if(timer)clearInterval(timer);});
</script>
<template>
 <UiCard class="mt-6">
  <template #header><div class="flex items-center gap-3"><Layers3 :size="22" class="text-brand"/><div>
   <h2 class="text-lg font-extrabold">Clase Viva · Repasa a tu ritmo</h2>
   <p class="mt-1 text-xs text-muted">Tarjetas y microlecciones revisadas y publicadas por tus profesores.</p>
  </div></div></template>
  <UiAlert v-if="reviewError" tone="warning">{{reviewError}} <UiButton size="sm" variant="secondary" :disabled="saving||loading" @click="load()">Actualizar progreso</UiButton></UiAlert>
  <p v-if="loading" class="text-xs text-muted">Cargando el material de repaso…</p>
  <UiAlert v-else-if="error" tone="warning">{{error}}</UiAlert>
  <p v-else-if="!assets.length" class="text-sm text-muted">Tus docentes todavía no han publicado tarjetas o microlecciones.</p>
  <section v-if="reviewReady&&!loading&&!error&&study.total" class="mb-4 space-y-3 rounded-2xl border border-outline bg-surface-muted p-4">
   <div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="text-base font-extrabold">Tu repaso de hoy</h3><p class="text-xs text-muted">Incluye los mazos publicados que se muestran en esta página.</p></div>
   <UiButton :disabled="saving||!study.due" @click="startStudy">{{study.due?'Empezar repaso':'Estás al día'}}</UiButton></div>
   <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <div v-for="metric in [{label:'Pendientes ahora',value:study.due},{label:'Nuevas',value:study.newCards},{label:'Ya repasadas',value:study.reviewed},{label:'Programadas',value:study.scheduled}]" :key="metric.label" class="rounded-xl border border-outline bg-surface p-3"><p class="text-xs text-muted">{{metric.label}}</p><p class="text-xl font-extrabold">{{metric.value}}</p></div>
   </div>
   <p v-if="study.nextAt!==null" class="text-xs text-muted">Siguiente vencimiento programado: {{new Date(study.nextAt).toLocaleString('es-CO')}}.</p>
   <p class="text-xs text-muted">Se priorizan las tarjetas vencidas antes de las nuevas. Es un indicador de repaso personal, no una calificación.</p>
  </section>
  <div v-if="!loading&&!error&&assets.length" class="grid gap-5 lg:grid-cols-2">
   <article v-for="asset in assets" :key="asset.id" :ref="el=>bindDeck(asset.id,el)" class="min-w-0 rounded-2xl border border-outline p-4">
    <div class="flex items-start justify-between gap-2">
     <div>
      <p class="text-xs font-extrabold uppercase tracking-wider text-brand">{{asset.kind==='FLASHCARDS'?'Tarjetas de estudio':'Microlección'}}</p>
      <h3 class="mt-2 text-base font-extrabold">{{asset.title}}</h3>
      <p class="mt-1 text-xs text-muted">{{asset.reflection.session.title}}</p>
     </div>
     <BookOpenCheck :size="20" class="shrink-0 text-brand"/>
    </div>
    <template v-if="asset.kind==='FLASHCARDS'">
     <div class="mt-4 flex items-center justify-between gap-2 text-xs text-muted">
      <span>Tarjeta {{position(asset)+1}} de {{cards(asset).length}}</span>
      <span>{{countKnown(asset)}} recordadas · {{reviewReady?dueCount(asset):'—'}} pendientes</span>
     </div>
     <button type="button" data-study-card :aria-pressed="Boolean(flips[asset.id])"
      aria-label="Girar tarjeta para ver la respuesta"
      class="mt-3 flex min-h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-brand/30 bg-brand-soft p-5 text-center transition hover:border-brand"
      @click="flips[asset.id]=!flips[asset.id]">
      <p class="text-xs font-bold uppercase tracking-widest text-brand">{{flips[asset.id]?'Respuesta':'Pregunta'}}</p>
      <p class="mt-4 whitespace-pre-wrap text-lg font-extrabold text-ink">
       {{flips[asset.id]?cards(asset)[position(asset)]?.back:cards(asset)[position(asset)]?.front}}
      </p>
      <p class="mt-4 text-xs text-muted">Toca para {{flips[asset.id]?'ver la pregunta':'descubrir la respuesta'}}</p>
     </button>
     <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <UiButton variant="secondary" size="sm" :disabled="position(asset)===0" @click="next(asset,-1)">
       <ChevronLeft :size="14"/> Anterior
      </UiButton>
      <UiButton variant="secondary" size="sm" :disabled="position(asset)>=cards(asset).length-1" @click="next(asset,1)">
       Siguiente <ChevronRight :size="14"/>
      </UiButton>
     </div>
     <div class="mt-3 flex flex-wrap gap-2">
      <UiButton variant="secondary" size="sm" :disabled="!reviewReady||saving||!flips[asset.id]||!isDue(asset)" @click="mark(asset,'review')"><RotateCcw :size="14"/> Repasar</UiButton>
      <UiButton size="sm" :disabled="!reviewReady||saving||!flips[asset.id]||!isDue(asset)" @click="mark(asset,'known')"><CheckCircle2 :size="14"/> La recuerdo</UiButton>
      <button class="text-xs font-semibold text-muted underline" @click="reset(asset)">Primera tarjeta</button>
     </div>
     <p v-if="reviewReady" class="mt-3 text-xs font-semibold">Próximo repaso: {{dueDate(asset)}}. <button type="button" class="underline" :disabled="!dueCount(asset)||saving" @click="nextDue(asset)">Ir a pendiente</button></p>
     <p class="mt-3 text-xs text-muted">El progreso se guarda entre sesiones. Si recuerdas una tarjeta, se amplía su intervalo; si necesitas repasar, vuelve en 10 minutos. No modifica tus calificaciones ni competencias verificadas.</p>
    </template>
    <div v-else class="mt-4">
     <p class="whitespace-pre-wrap text-sm leading-6">{{micro(asset).summary}}</p>
     <div class="mt-4 space-y-3">
      <div v-for="(step,index) in micro(asset).steps" :key="index" class="rounded-xl bg-surface-muted p-4">
       <p class="text-xs font-extrabold text-brand">Paso {{index+1}} · {{step.heading}}</p>
       <p class="mt-2 whitespace-pre-wrap text-sm leading-6">{{step.body}}</p>
      </div>
     </div>
     <div v-if="micro(asset).reviewPrompt" class="mt-4 rounded-xl border border-outline p-4">
      <p class="text-xs font-bold text-brand">Para comprobar lo aprendido</p>
      <p class="mt-2 text-sm">{{micro(asset).reviewPrompt}}</p>
     </div>
    </div>
   </article>
  </div>
 </UiCard>
</template>
