import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const RESEARCH_PROMPT = `あなたは航空券セール専門のリサーチャーです。日本発(国内線・国際線問わず)の航空券セール・お得な情報を調査してください。

対象は以下の両方です:
(a) 現在進行中で、まだ申込・購入が可能なセール
(b) 今後2週間以内に開始予定のセール

ANA、JAL、Peach、Jetstar Japan、Spring Japan、ZIPAIR、AirAsiaなどの航空会社や、スカイスキャナー、トラベルWatch、格安航空券比較サイトなどの情報源を検索してください。今日の日付を基準に、情報が古すぎず直近で有効なものかを必ず確認してください。

見つけたセールは、路線(出発地→目的地)・割引率または価格・予約可能期間・旅行可能期間・情報源のURLを明記して、日本語のテキストでまとめてください。割引率が大きい、または価格が特に安いものを優先して上位に並べてください。実在しない情報や出典不明の情報は含めないでください。

目立ったセールが見つからなかった場合は、正直にその旨を書いてください。装飾や前置きは不要です。調査結果の本文のみを返してください。`;

export async function findFlightDeals() {
  const message = await anthropic.messages.create({
    model: 'claude-opus-5',
    max_tokens: 4096,
    output_config: { effort: 'medium' },
    tools: [
      {
        type: 'web_search_20260209',
        name: 'web_search',
        max_uses: 8,
      },
    ],
    messages: [{ role: 'user', content: RESEARCH_PROMPT }],
  });

  const text = message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n\n')
    .trim();

  return text || '本日は目立った新着セール情報を見つけられませんでした。';
}
