import {Module} from '@nestjs/common';
import {ClassSummaryController} from './presentation/class-summary.controller.js';
import {ClassSummaryUseCases} from './application/class-summary-use-cases.js';
import {SuggestClassSummaryUseCase} from './application/suggest-class-summary.js';
import {PrismaClassSummaryRepository} from './infrastructure/prisma-class-summary-repository.js';
import {OpenAiClassSummaryAdapter} from './infrastructure/openai-class-summary-adapter.js';
import {FlashcardReviewsController} from './presentation/flashcard-reviews.controller.js';
import {FlashcardReviews} from './application/flashcard-reviews.js';
import {PrismaFlashcardReviews} from './infrastructure/prisma-flashcard-reviews.js';
import {AiLearningAssetsController} from './presentation/ai-learning-assets.controller.js';
import {SuggestLearningAssetUseCase} from './application/suggest-learning-asset.js';
import {PrismaAiLearningAssetsRepository} from './infrastructure/prisma-ai-learning-assets.js';
import {OpenAiLearningAssetAdapter} from './infrastructure/openai-learning-asset-adapter.js';
import {LearningAssetsController} from './presentation/learning-assets.controller.js';
import {LearningAssetsUseCases} from './application/learning-assets-use-cases.js';
import {PrismaLearningAssetsRepository} from './infrastructure/prisma-learning-assets-repository.js';
import {SosReferralsController} from './presentation/sos-referrals.controller.js';
import {SosReferralUseCases} from './application/sos-referral-use-cases.js';
import {PrismaSosReferralRepository} from './infrastructure/prisma-sos-referral-repository.js';
import {TeachingMethodologyController} from './presentation/methodology.controller.js';
import {TeacherMethodologyUseCases} from './application/methodology-use-cases.js';
import {PrismaMethodologyRepository} from './infrastructure/prisma-methodology-repository.js';
import {StudentProgressController} from './presentation/student-progress.controller.js';
import {StudentProgressUseCases} from './application/student-progress-use-cases.js';
import {PrismaStudentProgressRepository} from './infrastructure/prisma-student-progress-repository.js';
import {PracticeController} from './presentation/practice.controller.js';
import {PracticeUseCases} from './application/practice-use-cases.js';
import {PrismaPracticeRepository} from './infrastructure/prisma-practice-repository.js';
import {ClassAliveController} from './presentation/class-alive.controller.js';
import {ReflectionUseCases} from './application/reflection-use-cases.js';
import {PrismaReflectionRepository} from './infrastructure/prisma-reflection-repository.js';
import {PrismaMembershipAdapter} from '../academics/infrastructure/prisma-subject-repository.js';
import {SuggestClassPracticeUseCase} from './application/suggest-practice-use-case.js';
import {PrismaAiPracticeRepository} from './infrastructure/prisma-ai-practice-repository.js';
import {OpenAiPracticeAdapter} from './infrastructure/openai-practice-adapter.js';
import {AiClassAliveController} from './presentation/ai-class-alive.controller.js';
import {ProfeSosController} from './presentation/profe-sos.controller.js';
import {AskProfeSosUseCase} from './application/ask-profe-sos-use-case.js';
import {PrismaStudentTutorRepository} from './infrastructure/prisma-student-tutor-repository.js';
import {OpenAiTutorAdapter} from './infrastructure/openai-tutor-adapter.js';

@Module({
 controllers:[AiLearningAssetsController,LearningAssetsController,SosReferralsController,TeachingMethodologyController,StudentProgressController,PracticeController,ClassAliveController,AiClassAliveController,ProfeSosController,FlashcardReviewsController,ClassSummaryController],
 providers:[{
  provide:ClassSummaryUseCases,
  useFactory:()=>new ClassSummaryUseCases(new PrismaClassSummaryRepository(),new PrismaMembershipAdapter()),
 },{
  provide:SuggestClassSummaryUseCase,
  useFactory:()=>new SuggestClassSummaryUseCase(
    new PrismaClassSummaryRepository(),new PrismaMembershipAdapter(),new OpenAiClassSummaryAdapter(),
  ),
 },{
  provide:FlashcardReviews,
  useFactory:()=>new FlashcardReviews(new PrismaFlashcardReviews(),new PrismaMembershipAdapter()),
 },{
  provide:SuggestLearningAssetUseCase,
  useFactory:()=>new SuggestLearningAssetUseCase(
   new PrismaAiLearningAssetsRepository(),new PrismaMembershipAdapter(),new OpenAiLearningAssetAdapter(),
  ),
 },{
  provide:LearningAssetsUseCases,
  useFactory:()=>new LearningAssetsUseCases(new PrismaLearningAssetsRepository(),new PrismaMembershipAdapter()),
 },{
  provide:SosReferralUseCases,
  useFactory:()=>new SosReferralUseCases(new PrismaSosReferralRepository(),new PrismaMembershipAdapter()),
 },{
  provide:TeacherMethodologyUseCases,
  useFactory:()=>new TeacherMethodologyUseCases(new PrismaMethodologyRepository(),new PrismaMembershipAdapter()),
 },{
  provide:StudentProgressUseCases,
  useFactory:()=>new StudentProgressUseCases(new PrismaStudentProgressRepository(),new PrismaMembershipAdapter()),
 },{
  provide:PracticeUseCases,
  useFactory:()=>new PracticeUseCases(new PrismaPracticeRepository(),new PrismaMembershipAdapter()),
 },{
    provide:ReflectionUseCases,
    useFactory:()=>new ReflectionUseCases(new PrismaReflectionRepository(),new PrismaMembershipAdapter()),
  },{
  provide:AskProfeSosUseCase,
  useFactory:()=>new AskProfeSosUseCase(
    new PrismaStudentTutorRepository(),new PrismaMembershipAdapter(),new OpenAiTutorAdapter(),
  ),
 },{
  provide:SuggestClassPracticeUseCase,
  useFactory:()=>new SuggestClassPracticeUseCase(
    new PrismaAiPracticeRepository(),new PrismaMembershipAdapter(),new OpenAiPracticeAdapter(),
  ),
 }],
})
export class LearningModule {}
