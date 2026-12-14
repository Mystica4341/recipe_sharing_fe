import type { AiChatMessage, Recipe } from '../types/models';
import type { Language } from '../i18n/translations';

/**
 * Context-aware AI Chef Assistant API client.
 * Currently uses an intelligent recipe-aware responder so you can test the full UX
 * immediately before wiring your GEMINI_API_KEY backend endpoint (/ai/chat).
 */
export const aiChefApi = {
  async askChef(params: {
    recipe: Recipe;
    question: string;
    lang: Language;
  }): Promise<AiChatMessage> {
    const { recipe, question, lang } = params;

    // Simulate natural response latency
    await new Promise((resolve) => setTimeout(resolve, 480));

    const q = question.toLowerCase();
    const ingredientNames = recipe.ingredients.map((i) => i.name).join(', ') || '—';
    const perServingKcal = Math.round(
      Math.max(180, (recipe.ingredients.length * 145 + recipe.cookingTimeMinutes * 3) / Math.max(1, recipe.servings)),
    );

    let reply: string;

    if (
      q.includes('thay thế') ||
      q.includes('substitut') ||
      q.includes('hết') ||
      q.includes('replace')
    ) {
      reply =
        lang === 'vi'
          ? `Với món "${recipe.title}" (nguyên liệu chính: ${ingredientNames}):\n• Nếu thiếu gia vị tươi (gừng, hành), bạn có thể dùng bột khô với tỷ lệ 1/3.\n• Nếu thiếu nước dùng xương, có thể nấu nhanh bằng nấm hương khô + củ cải trắng ninh 25 phút để lấy vị ngọt thanh.\n• Nếu cần thay chất béo hoặc kem, sữa tươi nguyên kem + 1 thìa bơ lạt là phương án gần vị nhất.`
          : `For "${recipe.title}" (key ingredients: ${ingredientNames}):\n• Missing fresh aromatics? Use 1/3 the amount in dried spices.\n• Out of bone stock? Simmer dried shiitake mushrooms and white radish for 25 minutes for clean umami depth.\n• Need a dairy swap? Whole milk whisked with a tablespoon of melted butter works well for body.`;
    } else if (
      q.includes('mặn') ||
      q.includes('ngọt') ||
      q.includes('chữa') ||
      q.includes('salty') ||
      q.includes('fix')
    ) {
      reply =
        lang === 'vi'
          ? `Mẹo chữa cháy nhanh cho "${recipe.title}":\n1. Nếu lỡ tay hơi mặn: thả 2–3 lát khoai tây sống (hoặc củ cải trắng) đun nhỏ lửa 8 phút rồi vớt ra, thêm chút nước lọc ấm và cân bằng lại bằng 1/2 thìa đường phèn hoặc vài giọt chanh.\n2. Nếu hơi ngọt: thêm nước cốt chanh hoặc chút muối hạt, tránh cho thêm nước mắm quá tay làm át mùi thơm.`
          : `Quick rescue tips for "${recipe.title}":\n1. Too salty? Simmer 2–3 raw potato or radish slices gently for 8 minutes to absorb excess salt, dilute with warm water, and brighten with a squeeze of lime.\n2. Too sweet? Balance with acid (lime juice or rice vinegar) plus a small pinch of salt.`;
    } else if (q.includes('khét') || q.includes('cháy') || q.includes('burn')) {
      reply =
        lang === 'vi'
          ? `Để nấu "${recipe.title}" trong ${recipe.cookingTimeMinutes} phút mà không bị khét:\n• Luôn làm nóng chảo/nồi trước rồi mới cho dầu, sau đó hạ lửa vừa khi phi thơm hành tỏi.\n• Với các bước ninh hoặc sốt (${recipe.steps.length} bước), khuấy nhẹ đáy nồi mỗi 5–7 phút và thêm 1–2 thìa nước nóng nếu thấy nước rút quá nhanh.`
          : `To cook "${recipe.title}" (${recipe.cookingTimeMinutes} mins) without scorching:\n• Preheat the pan before adding oil, then drop to medium-low once aromatics hit the heat.\n• Across the ${recipe.steps.length} steps, stir the bottom every 5–7 minutes and splash in 1–2 tbsp warm water if the liquid reduces too fast.`;
    } else if (q.includes('calo') || q.includes('calori') || q.includes('dinh dưỡng')) {
      reply =
        lang === 'vi'
          ? `Ước tính dinh dưỡng cho "${recipe.title}" (${recipe.servings} khẩu phần):\n• Năng lượng: khoảng ~${perServingKcal} kcal / phần.\n• Thời gian chuẩn bị & nấu: ${recipe.cookingTimeMinutes} phút.\n• Mẹo giảm calo: giảm bớt 30% phần tinh bột/dầu ăn và tăng thêm rau xanh ăn kèm.`
          : `Estimated nutrition for "${recipe.title}" (${recipe.servings} servings):\n• Calories: ~${perServingKcal} kcal per serving.\n• Total time: ${recipe.cookingTimeMinutes} mins.\n• Lighter variation: cut added oil/starches by ~30% and double up on fresh herbs and greens.`;
    } else if (q.includes('chay') || q.includes('vegan') || q.includes('vegetarian')) {
      reply =
        lang === 'vi'
          ? `Biến tấu "${recipe.title}" thành phiên bản chay:\n• Thay đạm động vật bằng đậu hũ chiên giòn, nấm đùi gà áp chảo hoặc tàu hũ ky.\n• Thay nước mắm thường bằng nước mắm chay nấu từ thơm (dứa) hoặc nước tương lên men tự nhiên.\n• Nước dùng có thể ninh từ củ cải trắng, bắp Mỹ và nấm hương để giữ độ ngọt thanh.`
          : `Adapting "${recipe.title}" to plant-based:\n• Swap animal protein for pan-seared king oyster mushrooms, crispy tofu, or yuba.\n• Replace fish sauce with pineapple-based vegan fish sauce or light soy sauce.\n• Build broth sweetness using charred onion, sweet corn, daikon, and dried shiitake.`;
    } else {
      reply =
        lang === 'vi'
          ? `Tôi đang xem công thức "${recipe.title}" (${recipe.servings} phần, ${recipe.cookingTimeMinutes} phút, ${recipe.ingredients.length} nguyên liệu, ${recipe.steps.length} bước).\n\nBạn có thể hỏi cụ thể hơn về:\n• Nguyên liệu thay thế cho ${recipe.ingredients[0]?.name ?? 'món này'}\n• Xử lý sự cố lúc nấu (mặn, khét, chưa chín tới)\n• Cách tính calo hoặc biến tấu chay/ít béo.`
          : `I'm looking at "${recipe.title}" (${recipe.servings} servings, ${recipe.cookingTimeMinutes} mins, ${recipe.ingredients.length} ingredients, ${recipe.steps.length} steps).\n\nFeel free to ask specifically about:\n• Substitutions for ${recipe.ingredients[0]?.name ?? 'any ingredient'}\n• Troubleshooting while cooking (too salty, burning, texture issues)\n• Calorie estimates, vegan adaptations, or drink pairings.`;
    }

    return {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: reply,
      createdAt: new Date().toISOString(),
      tokensUsed: 120 + Math.floor(reply.length / 4),
    };
  },
};
