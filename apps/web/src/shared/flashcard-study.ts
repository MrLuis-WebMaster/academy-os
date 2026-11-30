export type StudyAsset={id:string;cardCount:number};
export type StudyReview={assetId:string;cardIndex:number;dueAt:string;stage:number};
export function studyOverview(assets:readonly StudyAsset[],reviews:Readonly<Record<string,StudyReview>>,now:number){
 let total=0,newCards=0,due=0,scheduled=0,reviewed=0;
 let firstDue:{assetId:string;cardIndex:number;priority:number}|null=null;
 let nextAt:number|null=null;
 for(const asset of assets){
  for(let index=0;index<asset.cardCount;index++){
   total++;
   const review=reviews[asset.id+':'+index];
   const date=review?Date.parse(review.dueAt):NaN;
   if(!review||!Number.isFinite(date)){
    newCards++;due++;
    if(!firstDue)firstDue={assetId:asset.id,cardIndex:index,priority:Number.POSITIVE_INFINITY};
   }else{
    reviewed++;
    if(date<=now){
     due++;
     if(!firstDue||date<firstDue.priority)firstDue={assetId:asset.id,cardIndex:index,priority:date};
    }else{
     scheduled++;
     if(nextAt===null||date<nextAt)nextAt=date;
    }
   }
  }
 }
 return {total,newCards,due,scheduled,reviewed,nextAt,firstDue:firstDue?{assetId:firstDue.assetId,cardIndex:firstDue.cardIndex}:null};
}
