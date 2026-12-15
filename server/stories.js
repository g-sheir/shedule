import {Problem,requireThat,text} from './validation.js'
import {characters,poses,props,scenes} from '../src/lib/artwork.js'
// Page descriptions contain only plain text and indices into the illustrated scene set.
// Keep indices stable so generated books and backups retain their original artwork.
const rangeInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const isCharacter=n=>rangeInt(n,characters.length-1);
function cleanStory(story){
  requireThat(story && Array.isArray(story.pages)&&story.pages.length>=1&&story.pages.length<=24,'绘本需要 1 至 24 页');
  requireThat(isCharacter(story.hero)&&isCharacter(story.friend),'请选择绘本角色');
  return {
    hero:story.hero,friend:story.friend,
    question:text(story.question??'',120),
    pages:story.pages.map(p=>{
      requireThat(p && rangeInt(p.scene,scenes.length-1)&&rangeInt(p.pose,poses.length-1)&&rangeInt(p.companion,poses.length)
        &&rangeInt(p.prop,props.length-1),'无效的插图信息');
      return {scene:p.scene,pose:p.pose,companion:p.companion,prop:p.prop,copy:text(p.copy,300,true)};
    })
  };
}
function splitStory(source){
  const pages=[];
  for(const paragraph of source.split(/\n+/)){
    let page='';
    for(const sentence of paragraph.trim().match(/[^。！？!?；…]+[。！？!?；…]*[”」’]?|[。！？!?；…]+/gu)??[]){
      if(page && Array.from(page+sentence).length>64){pages.push(page);page=''}
      const chars=Array.from(sentence);
      while(chars.length>78)pages.push(chars.splice(0,64).join(''));
      page+=chars.join('');
    }
    if(page.trim())pages.push(page);
  }
  requireThat(pages.length>0&&pages.length<=24,'分页后请控制在 1 至 24 页，可减少换行或缩短正文。');
  return pages;
}
const settings=[
  [/牙齿小镇|牙刷小火车/,15],[/米饭山/,13],
  [/洗漱间|洗手间|洗手台|刷牙|牙刷/,14],[/厨房|餐桌|吃饭|饭碗|吃[早午晚]饭/,12],
  [/卧室|睡觉|床边|被窝|枕头|晚安/,11],[/星空|月亮|月光|星星|夜空/,10],
  [/萤火虫|夜晚|夜里|黑夜/,9],[/夕阳|黄昏|日落|晚霞/,8],[/蘑菇|魔法/,7],
  [/屋里|房间|书架|客厅|地毯/,6],[/沙滩|大海|海边|海浪|灯塔/,5],
  [/雨|水洼/,4],[/彩虹|花田|花园/,3],[/小桥|河|溪/,2],[/树林|森林|树下/,1],[/家门|房子|出门/,0]
];
function describeScene(copy,index){
  const scene=settings.find(([pattern])=>pattern.test(copy))?.[1]??[0,1,2,7,3,8,10,11][index%8];
  const pose=/睡|闭上眼|休息|坐下/.test(copy)?3:/哭|伤心|害怕|怎么|担心|生气|不敢/.test(copy)?1:/笑|跳|高兴|开心|成功|快乐/.test(copy)?2:0;
  const prop=[/风筝/,/纸船/,/气球/,/苹果/,/星星/,/红伞|雨伞/,/种子|嫩芽|小苗/,/吃饭|吃[早午晚]饭|饭碗|米饭/,/刷牙|牙刷|牙膏/].findIndex(r=>r.test(copy))+1;
  return {scene,pose,prop,companion:/一起|朋友|伙伴|大家/.test(copy)?1:0,copy};
}

function generateBook(spec){
  requireThat(spec&&isCharacter(spec.hero),'请选择主角');
  const hero=spec.hero,friend=(hero+1+Math.floor(Math.random()*(characters.length-1)))%characters.length;
  const h=characters[hero].name,f=characters[friend].name;
  const name=text(spec.name??'',12)||characters[hero].nickname;
  const message=text(spec.message??'',80);
  const pages=[];
  if(spec.mode==='custom'){
    const source=text(spec.source,2400,true);
    pages.push(...splitStory(source).map(describeScene));
    return {title:text(spec.title,80,true),author:'家庭原创',story:cleanStory({hero,friend,pages,question:message})};
  }
  requireThat(spec.mode==='compose'&&['little','middle','older'].includes(spec.age),'请选择适读年龄');
  const young=spec.age==='little',older=spec.age==='older';
  const pick=options=>options[Math.floor(Math.random()*options.length)];
  const place=pick([1,2,3,5,7]);
  const where={1:'森林里',2:'小桥旁',3:'花田里',5:'沙滩上',7:'蘑菇园里'}[place];
  const color=pick(['柠檬黄','樱桃红','天空蓝','橘子色']);
  const sound=pick(['叮铃铃','沙沙沙','扑噜噜']);
  const suffix=pick(['小小的声音，刚好够两只耳朵听见。','树梢上的风也停下来听。','一片叶子悄悄落在脚边。']);
  let title,question;
  // 0 walk, 1 curious, 2 joyful, 3 resting. Companion 0 is absent, 1–4 map to the same poses.
  function add(scene,pose,companion,prop,short,normal,extra=''){
    pages.push({scene,pose,companion,prop,copy:young?short:normal+(older?extra:'')});
  }
  switch(spec.theme){
    case 'sleep': {
      const tune=pick(['呼噜噜，呼噜噜','沙啦啦，沙啦啦','呜呜，呼呼']);
      title=pick([name+'的晚安口袋','谁还没有说晚安','装在口袋里的夜晚']);
      question='如果你有一个晚安口袋，今晚想收进什么声音？';
      add(8,0,0,0,`太阳下山啦，${h}${name}还不困。`,`太阳把最后一点橘红色藏到了山背后。${h}${name}摸摸口袋，里面空空的。`,'昨晚做的好梦，大概从口袋的小洞里溜走了。');
      add(1,1,0,0,'“咦，谁在打呼噜？”',`“${tune}。”咦，谁在打呼噜？原来风把脸埋进了树叶里。`,'“送我一点困意吧。”风轻轻点了点头。');
      add(9,0,1,0,`${f}说：“装一点风声吧。”`,`${f}正歪着头听。“来，装一点风声。睡不着时，它会唱歌。”`,suffix);
      add(9,2,3,5,'口袋一闪一闪，是小星星吗？',`${name}撑开口袋。一点金光飞了进来，又飞了出去。萤火虫也想听风唱歌！`,'它在空中绕了一个圆，像在补那个小洞。');
      add(10,3,4,0,'月亮打了一个大哈欠。',`两个小伙伴并排坐下。月亮打了个哈欠，${f}也打了个哈欠。轮到谁了？`,'一个圆圆的哈欠，一路滚到了脚边。');
      add(11,3,0,0,`“呼噜噜。”晚安，${name}。`,`${name}把口袋放在枕边。“${tune}。”只听了半支歌，剩下的半支，就在梦里听了。`,'那只小口袋鼓鼓的，刚好装下一个好梦。');
      break;
    }
    case 'meal': {
      title=pick(['米饭山上的小树',`${name}的饭碗里有座山`]);
      question='如果你的饭碗是一幅画，你会用什么菜画一座花园？';
      add(12,0,0,8,`吃饭啦！${h}${name}洗好手。`,`“吃饭啦！”${h}${name}洗好手，坐到桌前。咦，饭碗里怎么长出了一棵小树？`,'白白的米饭堆成一座山，小树就站在山顶上。');
      add(13,1,2,0,`${f}说：“小树是西兰花！”`,`${name}凑近瞧了瞧。“我没吃过小树。”${f}笑了：“那是西兰花呀！”`,'一朵挨着一朵，仔细数数，山那边还藏着一片森林。');
      add(13,0,0,0,'闻一闻，小树香香的。',`${name}用勺子轻轻碰了碰树梢。小树晃了晃，飘来一股暖暖的菜香。`,'“要是只尝一小朵，会是什么味道呢？”');
      add(12,1,0,8,'尝一小口。嚼呀嚼，甜甜的！',`${name}舀了一小朵，放进嘴里慢慢嚼。先是软软的，后来，竟然有一点甜。`,'咽下去以后，嘴里还留着一丝清香。');
      add(12,2,3,0,`${f}说：“再找找小花！”`,`“我还找到一朵橙色的小花！”${f}往盘子里一指。${name}猜到了：“是胡萝卜！”`,'两个小伙伴把花和树摆在一起，给米饭山添了一座小花园。');
      add(8,3,0,0,'“我吃饱啦。明天再种小树！”',`“我吃饱啦！”${name}收好碗，望向窗外。夕阳下，院子里也站着一排西兰花。`,'风一吹，那些高高的“西兰花”就沙沙地笑了。');
      break;
    }
    case 'brush': {
      title=pick(['牙刷小火车',`${name}和最后一站`]);
      question='如果你来开牙刷小火车，怎么提醒自己别漏掉最后面的车站？';
      add(14,0,0,9,`刷牙啦！${h}${name}拿起牙刷。`,`睡前刷牙的时间到了。${h}${name}拿起牙刷，忽然听见一声长长的“呜——”。`,'镜子上冒出一串小泡泡，排成了一条弯弯的铁轨。');
      add(15,1,1,0,`${f}喊：“牙刷小火车，出发！”`,`镜子里开来一列红色小火车。${f}从车窗探出头：“小司机，牙齿小镇就交给你啦！”`,'每刷到一颗牙，那一站就会亮起一盏灯。');
      add(15,0,0,9,'刷刷刷，外面、里面、上面！',`${name}开动牙刷小火车。沿着牙齿外面轻轻刷，再绕到里面，再开过嚼东西的那一面。刷到哪儿，灯就亮到哪儿。`,'上上下下的车站，连成两串弯弯的小灯笼。');
      add(15,1,2,0,'咦，最里面还有一站！',`“等一等！”${f}指向隧道深处。${name}仔细一看，最里面还有一盏小灯没亮。`,'那里藏着一颗大牙，正安安静静地等着末班车。');
      add(14,2,0,9,'轻轻刷一刷。叮，灯亮啦！',`镜子前，${name}请大人帮忙，把最里面的大牙也轻轻刷到了。“叮！”最后一盏灯亮了。`,'吐掉泡泡，洗好牙刷，牙刷小火车停进了杯子车库。');
      add(11,3,0,0,'晚安，小火车。明早见！',`${name}钻进被窝，听见远处传来轻轻的汽笛声。“晚安，小火车。明天早上见！”`,'梦里，一张小小的车票从枕头底下露出一个角。');
      break;
    }
    case 'courage': {
      const away=pick(['送到桥那边的花田','带到小桥对面放飞']);
      title=name+'和会唱歌的小桥';
      question='遇到有点害怕的事情，你想请谁陪你迈出第一步？';
      add(0,0,0,1,`${h}${name}想去放风筝。`,`${h}${name}做了一只${color}的风筝，想把它${away}。`,'尾巴上系着三个蝴蝶结，风一吹，它们就排着队跳舞。');
      add(2,1,0,1,'小桥吱呀响。脚不肯走啦！',`“吱呀！”脚刚碰到木板，${name}就缩了回来。水在桥下跑得好快。`,'心里好像住进了一只敲小鼓的啄木鸟。');
      add(2,1,1,0,`“我陪你。”${f}说。`,`${f}走过来。“我也怕那声吱呀。要不，我们给小桥的歌打个拍子？”`,suffix);
      add(2,0,1,0,'一步，吱呀。两步，吱呀。',`“左脚，吱呀。右脚，吱呀。”${name}看着脚下的一块木板，一次只走一步。`,'走到一半，他们停下来，看一片树叶从桥底漂过去。');
      add(3,2,3,1,'到了！风筝飞起来啦！',`唱到第八个“吱呀”，脚下忽然软了。是草地！风筝呼地一下冲上了天空。`,'天上多了一条摇来摇去的小尾巴。');
      add(8,0,1,1,'回家路上，小桥还在唱歌。',`回家的时候，小桥又唱起来了。这回，${name}先唱了第一句：“左脚，吱呀！”`,'那面小鼓偶尔还会响，可脚已经知道该往哪里走了。');
      break;
    }
    case 'share': {
      const treat=pick(['脆苹果','红苹果','香苹果']);
      title=pick(['一个苹果，两种声音',name+'的半个苹果']);
      question='你愿意和朋友分享什么？有没有想留给自己的东西？';
      add(place,0,0,4,`${h}${name}带了一个苹果。`,`${where}，${h}${name}掏出一个${treat}。闻一闻，连鼻尖都甜了。`,'这可是特意留到散步时才吃的。');
      add(place,1,2,4,`${f}也想尝一口。`,`${f}的肚子咕噜一响。“我能尝尝吗？”${name}抱紧苹果。只有一个呀。`,'它想和朋友一起吃，又舍不得那一大口甜。');
      add(place,1,4,4,'“让我想一想。”',`“让我想一想。”${name}说。${f}就在旁边坐下，等一朵云慢慢飘过去。`,'谁也没有催谁。');
      add(place,0,1,4,'“一人一半，好吗？”',`${name}把苹果分成两半。“我想留一半，另一半给你，好吗？”`,'两半苹果里，都藏着一颗小小的棕色种子。');
      add(place,2,3,0,'咔嚓！咯吱！真好听。',`“咔嚓！”“咯吱！”原来同一个苹果，在两张嘴巴里能唱出不一样的歌。`,'他们故意一快一慢，合奏了一支苹果进行曲。');
      add(8,3,4,0,'两个小肚子，暖乎乎。',`太阳也变成了半个红苹果。${f}指着天边说：“明天，我们再来听听梨的声音吧！”`);
      break;
    }
    case 'feelings': {
      const blocks=pick(['灯塔','城堡','高高的钟楼']);
      title=pick([name+'心里的小雷雨','生气的时候，听一听']);
      question='下次心里的小雷雨来了，你想试试哪种让自己舒服一点的办法？';
      add(6,0,0,0,`${h}${name}在搭积木。`,`${h}${name}要用积木盖一座${blocks}。一块、两块……就差最后一块了。`,'那块小小的三角形屋顶，像一顶等着戴上的帽子。');
      add(6,1,2,0,'哗啦！积木倒啦。',`${f}转身的时候，碰倒了积木。哗啦！${name}的脸一下子热起来。`,'耳朵里轰隆隆的，连道歉的声音都听不清了。');
      add(4,1,0,6,'“我很生气！想安静一会儿。”',`“我很生气，想一个人待一会儿。”${name}撑着伞，走到门口听雨。`,'雨点噼里啪啦，和心里的声音一模一样。');
      add(4,3,0,6,'吸气，闻花。呼气，吹泡泡。',`吸一口气，像在闻一朵花。慢慢吐出来，像吹一个很大的泡泡。再来一次。`,'雨还在下，胸口却一点点松开了。');
      add(3,0,1,0,'雨停啦。“一起搭吧！”',`${f}在彩虹下等它。“对不起，我能帮忙吗？”${name}想了想：“帮我扶住底下那一块吧。”`,suffix);
      add(6,2,3,0,'积木站稳了。两个朋友笑了。',`一个扶，一个搭。这回，${blocks}稳稳地站住了。顶上还多了一扇看彩虹的窗。`);
      break;
    }
    case 'friends': {
      title=name+'的纸船邮局';
      question='如果你也能寄出一只纸船，想在船上写什么？';
      add(6,0,0,2,`${h}${name}折了一只小船。`,`${h}${name}把一张纸折成小船。船舱里藏着一句一直没好意思说出口的话。`,'纸的一面是白的，另一面画着蓝蓝的波浪。');
      add(2,1,2,0,`桥边，${f}也在看水。`,`小桥边，${f}在数水里的石头。${name}想说点什么，嘴巴却像粘在了一起。`,'“你好”这两个字，怎么比整条河还长呢？');
      add(2,0,2,2,'纸船在岸上，慢慢滑过去。',`${name}把纸船沿着平平的石头推过去。“嘟——邮局送信啦！”`,'纸船没有下水，就靠到了朋友的小脚边。');
      add(2,1,3,2,'船里写着：“一起玩吗？”',`${f}展开小船，读出那句话：“一起玩吗？”它点点头，又在背面画了两双脚印。`,suffix);
      add(5,2,3,0,'两双脚印，跑到海边。',`沿着河边的小路，两双脚印一直跑到了海边。一串大，一串小，都歪歪扭扭。`,'浪花一来，两串脚印一起不见了。那就再跑一遍！');
      add(8,0,1,2,'“明天见！”这次说出来啦。',`天快黑了。${name}把纸船收好，大声说：“明天见！”这一次，连纸船都不用帮忙。`);
      break;
    }
    case 'nature': {
      const seed=pick(['圆滚滚的种子','小小的种子','水滴一样的种子']);
      title=pick([name+'的慢慢花','藏在泥土里的春天']);
      question='你想种下一颗什么种子？我们可以怎么照顾它？';
      add(0,0,0,0,`${h}${name}捡到一颗种子。`,`${h}${name}在门前捡到一颗${seed}。摇一摇，没声音。闻一闻，有点儿像泥土。`,'这么小的口袋，能装下什么呢？');
      add(7,0,1,0,`和${f}挖个坑，盖好土。`,`${f}帮忙挖了个小坑。${name}把种子放进去，盖上一层松松的土。`,'“晚安！”它们对地底下的小客人说。');
      add(4,1,0,6,'雨来了。怎么还没长大？',`滴答，滴答。雨来敲门了。第二天，地面还是平平的。“是不是睡过头了？”`,'它很想把土扒开看看，又怕吵醒了小种子。');
      add(7,3,0,0,'等一等，再等一等。',`${name}每天来唱一支短短的歌。它没看见，泥土下面，小白根正在悄悄伸懒腰。`,suffix);
      add(7,2,3,7,'两片小叶子，钻出来啦！',`第七天，歌才唱到一半，${f}就喊：“看！”两片嫩叶挤出泥土，像一双举起来的小手。`,'原来，在看不见的地方，也能长大。');
      add(3,0,1,0,'好多天后，花开了。',`好多天以后，一朵花在风里点头。它叫什么呢？${name}说：“就叫慢慢花吧。”`);
      break;
    }
    default: throw new Problem(400,'请选择故事主题');
  }
  if(message)pages.push({scene:11,pose:3,prop:0,companion:0,copy:message});
  return {title:text(spec.title??'',80)||title,author:'小芽原创',story:cleanStory({hero,friend,pages,question})};
}

export {cleanStory,generateBook}
