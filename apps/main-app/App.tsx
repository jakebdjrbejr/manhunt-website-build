import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './src/lib/supabase'
import CreateLobbyScreen from './src/screens/CreateLobbyScreen'
import { manhuntApi } from './src/lib/api'

type Game = { id:string; code:string; name:string; description:string; host_id:string; min_players:number; max_players:number; hunter_count:number; duration_minutes:number; status:string; player_count:number; created_at:string; ends_at:string|null }
type Member = { user_id:string; role:string; is_ready:boolean; status:string; profiles?:{username:string}|{username:string}[]|null }

const green='#b7ff35'
const cardFields='id,code,name,description,host_id,min_players,max_players,hunter_count,duration_minutes,status,player_count,created_at,ends_at'

export default function App(){
 const [session,setSession]=useState<Session|null>(null)
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [username,setUsername]=useState('')
 const [register,setRegister]=useState(false); const [busy,setBusy]=useState(false); const [message,setMessage]=useState('')
 const [tab,setTab]=useState<'games'|'leaderboard'|'profile'>('games')
 const [games,setGames]=useState<Game[]>([])
 const [currentGame,setCurrentGame]=useState<Game|null>(null); const [members,setMembers]=useState<Member[]>([])
 const [joinCode,setJoinCode]=useState(''); const [loading,setLoading]=useState(false)
 const [showCreate,setShowCreate]=useState(false)
 const [createPublic,setCreatePublic]=useState(false)
 const [leaderboard,setLeaderboard]=useState<Array<{id:string;username:string;catches:number}>>([])
 const [leaderboardLoading,setLeaderboardLoading]=useState(false)
 const [profile,setProfile]=useState<any>(null)
 const [remainingSeconds,setRemainingSeconds]=useState(0)

 useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])

 const refresh=useCallback(async()=>{
  if(!session?.user)return
  setLoading(true)
  try{
   const [g,p,m]=await Promise.all([
    supabase.from('games').select(cardFields).eq('status','lobby').eq('is_public',true).order('created_at',{ascending:false}).limit(30),
    supabase.from('profiles').select('id,username,bio,games_played,wins,losses,catches,avatar_url').eq('id',session.user.id).maybeSingle(),
    supabase.from('game_members').select('game_id').eq('user_id',session.user.id).in('status',['active','caught']).limit(1)
   ])
   if(g.error)throw g.error
   setGames((g.data||[]) as Game[]);setProfile(p.data)
   if(m.data?.[0]?.game_id){
    const {data:cg}=await supabase.from('games').select(cardFields).eq('id',m.data[0].game_id).maybeSingle()
    if(cg)setCurrentGame(cg as Game)
   }else setCurrentGame(null)
  }catch(e:any){setMessage(e.message||'Could not refresh MANHUNT data.')}
  finally{setLoading(false)}
 },[session])

 const loadLeaderboard=useCallback(async()=>{
  setLeaderboardLoading(true)
  const {data,error}=await supabase.from('profiles').select('id,username,catches').order('catches',{ascending:false}).order('username',{ascending:true}).limit(100)
  if(error){setMessage(error.message);setLeaderboard([])}else setLeaderboard((data||[]) as Array<{id:string;username:string;catches:number}>)
  setLeaderboardLoading(false)
 },[])
 useEffect(()=>{if(session&&tab==='leaderboard')loadLeaderboard()},[session,tab,loadLeaderboard])

 const loadMembers=useCallback(async(id:string)=>{
  const {data,error}=await supabase.from('game_members').select('user_id,role,is_ready,status,profiles(username)').eq('game_id',id).in('status',['active','caught']).order('joined_at')
  if(error){setMessage(error.message);return}
  setMembers((data||[]) as unknown as Member[])
 },[])

 useEffect(()=>{if(session)refresh();else{setGames([]);setCurrentGame(null)}},[session,refresh])
 useEffect(()=>{if(currentGame?.status!=='active'||!currentGame.ends_at){setRemainingSeconds(0);return}const tick=()=>setRemainingSeconds(Math.max(0,Math.ceil((new Date(currentGame.ends_at as string).getTime()-Date.now())/1000)));tick();const timer=setInterval(tick,1000);return()=>clearInterval(timer)},[currentGame?.status,currentGame?.ends_at])
 useEffect(()=>{if(!currentGame)return;loadMembers(currentGame.id);const channel=supabase.channel('mobile-game-'+currentGame.id).on('postgres_changes',{event:'*',schema:'public',table:'game_members',filter:'game_id=eq.'+currentGame.id},()=>loadMembers(currentGame.id)).on('postgres_changes',{event:'*',schema:'public',table:'games',filter:'id=eq.'+currentGame.id},()=>refresh()).subscribe();return()=>{supabase.removeChannel(channel)}},[currentGame?.id,loadMembers,refresh])

 async function authSubmit(){
  if(!email.trim()||password.length<8){setMessage('Enter an email and a password with at least 8 characters.');return}
  if(register&&!/^[A-Za-z0-9_]{3,20}$/.test(username.trim())){setMessage('Username must be 3–20 letters, numbers or underscores.');return}
  setBusy(true);setMessage('')
  const r=register?await supabase.auth.signUp({email:email.trim(),password,options:{data:{username:username.trim()}}}):await supabase.auth.signInWithPassword({email:email.trim(),password})
  setBusy(false);setMessage(r.error?.message||(register?'Check your email to verify your account.':'Signed in.'))
 }
 async function joinGame(code:string){
  const clean=code.trim().toUpperCase()
  if(!/^[A-Z0-9]{6}$/.test(clean)){setMessage('Enter the six-character game code.');return}
  setLoading(true);setMessage('')
  let data:any;try{data=await manhuntApi('join_game',{p_code:clean})}catch(e:any){setLoading(false);setMessage(e.message);return}
  setLoading(false)
  const id=data?.id
  if(id){const {data:g}=await supabase.from('games').select(cardFields).eq('id',id).single();if(g){setCurrentGame(g as Game);await loadMembers(id)}}
  setJoinCode('');await refresh()
 }
 async function gameAction(fn:string,args:Record<string,any>={}){
  if(!currentGame)return
  setLoading(true);setMessage('')
  try{await manhuntApi(fn,{p_game:currentGame.id,...args})}catch(e:any){setLoading(false);setMessage(e.message);return}
  setLoading(false)
  await refresh();await loadMembers(currentGame.id)
 }
 async function leave(){if(!currentGame)return;Alert.alert('Leave this game?','You will leave the current game.',[{text:'Cancel',style:'cancel'},{text:'Leave',style:'destructive',onPress:()=>gameAction('leave_game')}])}
 async function emergency(){if(!currentGame)return;Alert.alert('Emergency stop','This ends the game for everyone. Use it if anyone feels unsafe or needs the game to stop.',[{text:'Cancel',style:'cancel'},{text:'STOP GAME',style:'destructive',onPress:()=>gameAction('emergency_stop',{p_reason:'Player requested emergency stop'})}])}

 if(!session)return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><ScrollView contentContainerStyle={s.page}><Brand/><View style={s.card}><Text style={s.kicker}>PLAYER ACCOUNT</Text><Text style={s.heading}>{register?'Create account':'Welcome back'}</Text><Text style={s.body}>Sign in to the MANHUNT player platform.</Text>{register&&<Field value={username} onChangeText={setUsername} placeholder="Username (3–20 characters)"/>}<Field value={email} onChangeText={setEmail} placeholder="Email address" keyboardType="email-address"/><Field value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" secureTextEntry/>{!!message&&<Text style={s.message}>{message}</Text>}<Action title={register?'CREATE ACCOUNT':'SIGN IN'} onPress={authSubmit} disabled={busy} busy={busy}/><TouchableOpacity onPress={()=>{setRegister(!register);setMessage('')}}><Text style={s.link}>{register?'Already registered? Sign in':'New to MANHUNT? Create an account'}</Text></TouchableOpacity></View><Safety/><Text style={s.footer}>MANHUNT • PLAYER BUILD 0.3.0</Text></ScrollView></SafeAreaView>

 return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.top}><View><Text style={s.word}>MANHUNT</Text><Text style={s.tag}>PLAYER NETWORK</Text></View><TouchableOpacity onPress={refresh} style={s.refresh}><Text style={s.refreshText}>↻</Text></TouchableOpacity></View>
 <View style={s.tabs}>{(['games','leaderboard','profile'] as const).map(t=><TouchableOpacity key={t} onPress={()=>setTab(t)} style={[s.tab,tab===t&&s.tabActive]}><Text style={[s.tabText,tab===t&&s.tabTextActive]}>{t.toUpperCase()}</Text></TouchableOpacity>)}</View>
 <ScrollView contentContainerStyle={s.content}>
 {!!message&&<TouchableOpacity onPress={()=>setMessage('')} style={s.messageBox}><Text style={s.message}>{message}  ×</Text></TouchableOpacity>}
 {currentGame?.status==='active'?<View style={s.card}><Text style={s.kicker}>GAME IN PROGRESS</Text><Text style={s.heading}>{currentGame.name}</Text><Text style={s.code}>CODE  {currentGame.code}</Text><Text style={s.body}>Your assigned role: <Text style={{color:green,fontWeight:'900'}}>{(({hunter:'CHECKPOINT TEAM',hider:'CLUE TEAM'} as Record<string,string>)[members.find(m=>m.user_id===session.user.id)?.role||'']||'PENDING')}</Text></Text><Text style={s.subhead}>TIME REMAINING</Text><Text style={s.code}>{Math.floor(remainingSeconds/60).toString().padStart(2,'0')}:{(remainingSeconds%60).toString().padStart(2,'0')}</Text><Text style={s.body}>Stay within the agreed supervised public venue. No chasing, running, physical contact, roads, private property or sharing live location. Anyone can stop or leave the game.</Text><Text style={s.subhead}>CHECKPOINT CHALLENGE</Text><Text style={s.body}>This is a stationary, team-based clue game. Stay with your agreed team in the supervised public venue. Do not follow, chase, hide from, or approach other players. Use clues and checkpoints only; never share anyone’s live location.</Text><Action title="EMERGENCY STOP" kind="danger" onPress={emergency}/>{session.user.id!==currentGame.host_id&&<Action title="LEAVE GAME" kind="secondary" onPress={leave}/>}</View>:currentGame?<View style={s.card}><Text style={s.kicker}>CURRENT GAME</Text><Text style={s.heading}>{currentGame.name}</Text><Text style={s.code}>CODE  {currentGame.code}</Text><Text style={s.body}>{currentGame.player_count} / {currentGame.max_players} players · {currentGame.duration_minutes} min · {currentGame.hunter_count} checkpoint team member(s)</Text><Text style={s.subhead}>PLAYERS</Text>{members.map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <View key={m.user_id} style={s.member}><Text style={s.memberName}>{p?.username||'Player'}{m.user_id===session.user.id?' (you)':''}</Text><Text style={s.memberMeta}>{(({hunter:'CHECKPOINT TEAM',hider:'CLUE TEAM'} as Record<string,string>)[m.role]||'UNASSIGNED')} · {m.is_ready?'READY':'NOT READY'}</Text></View>})}<Action title="I'M READY" onPress={()=>gameAction('set_ready',{p_ready:true})} disabled={loading} /><Action title="NOT READY" kind="secondary" onPress={()=>gameAction('set_ready',{p_ready:false})} disabled={loading}/>{currentGame.host_id===session.user.id&&<Action title="START GAME" onPress={()=>gameAction('start_game')} disabled={loading}/>}<Action title="LEAVE LOBBY" kind="secondary" onPress={leave}/><Action title="EMERGENCY STOP" kind="danger" onPress={emergency}/></View>:tab==='games'?<>{showCreate?<CreateLobbyScreen isPublic={createPublic} onCancel={()=>setShowCreate(false)} onCreated={async(id)=>{const {data:g,error}=await supabase.from('games').select(cardFields).eq('id',id).single();if(error){setMessage(error.message);return}setCurrentGame(g as Game);setShowCreate(false);await loadMembers(id);await refresh()}}/>:<><View style={s.card}><Text style={s.kicker}>HOST A GAME</Text><Text style={s.heading}>Start something good.</Text><Text style={s.body}>Create a private game for invited players, or publish a public game for people to discover.</Text><View style={s.createActions}><TouchableOpacity style={s.createAction} onPress={()=>{setCreatePublic(false);setShowCreate(true)}}><Text style={s.createActionIcon}>🔒</Text><Text style={s.createActionTitle}>PRIVATE GAME</Text><Text style={s.createActionSub}>Invite with a code</Text></TouchableOpacity><TouchableOpacity style={[s.createAction,s.publicCreateAction]} onPress={()=>Alert.alert('Create a public game?','Only publish a game for a trusted group at a supervised public venue, with a responsible adult present. Never use this to arrange a meetup with strangers.',[{text:'Cancel',style:'cancel'},{text:'Continue',onPress:()=>{setCreatePublic(true);setShowCreate(true)}}])}><Text style={s.createActionIcon}>🌐</Text><Text style={s.createActionTitle}>PUBLIC GAME</Text><Text style={s.createActionSub}>Show in game browser</Text></TouchableOpacity></View></View><View style={s.card}><Text style={s.kicker}>JOIN A GAME</Text><Text style={s.heading}>Enter game code</Text><Text style={s.body}>Ask the host for their six-character code. Only join games with people you know and in a suitable supervised public place.</Text><Field value={joinCode} onChangeText={setJoinCode} placeholder="ABC123" autoCapitalize="characters" maxLength={6}/><Action title="JOIN GAME" onPress={()=>joinGame(joinCode)} disabled={loading} busy={loading}/></View><Text style={s.section}>PUBLIC GAMES</Text><Text style={s.body}>Only join games hosted by people you know, at a supervised public venue with a responsible adult present.</Text>{loading?<ActivityIndicator color={green}/>:games.length===0?<View style={s.card}><Text style={s.body}>No public games are available right now.</Text></View>:games.map(g=><View key={g.id} style={s.gameCard}><View style={s.row}><Text style={s.gameTitle}>{g.name}</Text><Text style={s.pill}>{g.player_count}/{g.max_players}</Text></View><Text style={s.body}>{g.description||'No description'} </Text><Text style={s.meta}>{g.duration_minutes} MIN · {g.min_players}+ PLAYERS · {g.hunter_count} HUNTER(S)</Text><Text style={s.codeSmall}>CODE {g.code}</Text><Action title="JOIN THIS GAME" onPress={()=>joinGame(g.code)} disabled={loading}/></View>)}</>}</>:tab==='leaderboard'?<><View style={s.card}><Text style={s.kicker}>GLOBAL RANKINGS</Text><Text style={s.heading}>All-time catches</Text><Text style={s.body}>Players ranked by their total confirmed digital catches.</Text><TouchableOpacity onPress={loadLeaderboard} style={s.refreshLeaderboard}><Text style={s.refreshLeaderboardText}>↻  REFRESH RANKINGS</Text></TouchableOpacity></View>{leaderboardLoading?<ActivityIndicator color={green} size="large"/>:leaderboard.length===0?<View style={s.card}><Text style={s.body}>No catch records yet. Confirmed catches will appear here.</Text></View>:<View style={s.card}>{leaderboard.map((player,index)=><View key={player.id} style={[s.leaderRow,index===0&&s.leaderFirst]}><View style={s.rankBadge}><Text style={s.rankText}>{index+1}</Text></View><View style={{flex:1}}><Text style={s.leaderName}>{player.username}</Text><Text style={s.leaderMeta}>{index===0?'TOP PLAYER':index<3?'TOP 3':'ALL-TIME RANKING'}</Text></View><View style={s.catchCount}><Text style={s.catchNumber}>{player.catches||0}</Text><Text style={s.catchLabel}>CATCHES</Text></View></View>)}</View>}</>:<><View style={s.card}><Text style={s.kicker}>PLAYER PROFILE</Text><Text style={s.heading}>{profile?.username||'Player'}</Text><Text style={s.body}>{session.user.email}</Text><View style={s.stats}><Stat label="GAMES" value={profile?.games_played??0}/><Stat label="WINS" value={profile?.wins??0}/><Stat label="CATCHES" value={profile?.catches??0}/></View><Text style={s.body}>Losses: {profile?.losses??0}</Text><Action title="SIGN OUT" kind="secondary" onPress={()=>supabase.auth.signOut()}/></View><Safety/></>}
 <Text style={s.footer}>MANHUNT • PLAYER BUILD 0.3.0</Text></ScrollView></SafeAreaView>
}

function Brand(){return <View style={s.brand}><View style={s.mark}><Text style={s.markText}>M</Text></View><Text style={s.word}>MANHUNT</Text><Text style={s.tag}>THE GAME STARTS HERE</Text></View>}
function Field(props:any){return <TextInput {...props} placeholderTextColor="#737b70" style={s.input}/>}
function Action({title,onPress,kind='primary',disabled=false,busy=false}:any){return <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.button,kind==='secondary'&&s.buttonSecondary,kind==='danger'&&s.buttonDanger,disabled&&{opacity:.55}]}>{busy?<ActivityIndicator color="#10130b"/>:<Text style={[s.buttonText,kind!=='primary'&&s.buttonTextSecondary]}>{title}</Text>}</TouchableOpacity>}
function Safety(){return <View style={s.notice}><Text style={s.noticeBody}>Play only in agreed public areas with appropriate supervision. Never use roads or private property. No physical contact, chasing anyone who opts out, or blocking exits. Anyone can stop the game or leave at any time.</Text></View>}
function Stat({label,value}:any){return <View style={s.stat}><Text style={s.statValue}>{value}</Text><Text style={s.statLabel}>{label}</Text></View>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#090b09'},page:{flexGrow:1,padding:22,justifyContent:'center',gap:20},brand:{alignItems:'center',marginBottom:8},mark:{width:62,height:62,borderRadius:18,borderWidth:1,borderColor:green,alignItems:'center',justifyContent:'center',backgroundColor:'#182011'},markText:{fontSize:36,fontWeight:'900',color:green},word:{color:'#f4f7f0',fontSize:25,fontWeight:'900',letterSpacing:4},tag:{color:green,fontSize:9,letterSpacing:3,marginTop:5},card:{backgroundColor:'#151b15',borderColor:'#2d3929',borderWidth:1,borderRadius:22,padding:20,gap:14,marginBottom:15,shadowColor:'#000',shadowOpacity:.22,shadowRadius:12,shadowOffset:{width:0,height:6},elevation:4},createActions:{flexDirection:'row',gap:10,marginTop:5},createAction:{flex:1,minHeight:126,backgroundColor:'#20291c',borderColor:'#52633e',borderWidth:1,borderRadius:16,padding:13,justifyContent:'center',gap:7},publicCreateAction:{backgroundColor:'#18251b',borderColor:green},createActionIcon:{fontSize:22},createActionTitle:{color:'#f6f8f3',fontSize:11,fontWeight:'900',letterSpacing:.7},createActionSub:{color:'#a4ada0',fontSize:10,lineHeight:15},refreshLeaderboard:{paddingVertical:9,alignSelf:'flex-start'},refreshLeaderboardText:{color:green,fontSize:10,fontWeight:'900',letterSpacing:1},leaderRow:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderBottomWidth:1,borderColor:'#293126'},leaderFirst:{backgroundColor:'#1b2818',borderRadius:12,paddingHorizontal:9},rankBadge:{width:34,height:34,borderRadius:11,backgroundColor:'#263221',alignItems:'center',justifyContent:'center'},rankText:{color:green,fontSize:14,fontWeight:'900'},leaderName:{color:'#f6f8f3',fontWeight:'900',fontSize:14},leaderMeta:{color:'#8f9a86',fontSize:9,fontWeight:'800',letterSpacing:1,marginTop:3},catchCount:{alignItems:'flex-end'},catchNumber:{color:green,fontSize:20,fontWeight:'900'},catchLabel:{color:'#8f9a86',fontSize:8,fontWeight:'900',letterSpacing:1},kicker:{color:green,fontSize:10,fontWeight:'900',letterSpacing:2},heading:{color:'#f6f8f3',fontSize:25,fontWeight:'900'},body:{color:'#a4ada0',fontSize:13,lineHeight:20},input:{backgroundColor:'#0b0e0b',borderColor:'#343d30',borderWidth:1,borderRadius:11,padding:14,color:'#fff',fontSize:15},button:{backgroundColor:green,borderRadius:11,padding:15,alignItems:'center',marginTop:3},buttonSecondary:{backgroundColor:'transparent',borderWidth:1,borderColor:'#46513f'},buttonDanger:{backgroundColor:'#ff4b4b'},buttonText:{color:'#10130b',fontWeight:'900',letterSpacing:1,fontSize:12},buttonTextSecondary:{color:'#e6ecdf'},link:{color:green,textAlign:'center',padding:8,fontWeight:'700'},notice:{borderLeftWidth:3,borderLeftColor:green,paddingLeft:13,gap:6,marginVertical:5},noticeBody:{color:'#929b8e',fontSize:11,lineHeight:17},footer:{color:'#596255',fontSize:9,textAlign:'center',letterSpacing:1,marginTop:12},top:{paddingHorizontal:20,paddingTop:14,paddingBottom:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},refresh:{padding:8},refreshText:{color:green,fontSize:28},tabs:{flexDirection:'row',borderBottomWidth:1,borderColor:'#283026',paddingHorizontal:15},tab:{flex:1,alignItems:'center',padding:15,borderBottomWidth:2,borderColor:'transparent'},tabActive:{borderColor:green},tabText:{color:'#7d8777',fontSize:10,fontWeight:'800',letterSpacing:1},tabTextActive:{color:green},content:{padding:17,paddingBottom:35},section:{color:green,fontSize:11,fontWeight:'900',letterSpacing:1.5,marginVertical:13},gameCard:{backgroundColor:'#141814',borderColor:'#293126',borderWidth:1,borderRadius:16,padding:16,marginBottom:12,gap:9},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},gameTitle:{color:'#f6f8f3',fontWeight:'900',fontSize:17,flex:1},pill:{color:green,borderColor:'#52633e',borderWidth:1,borderRadius:20,paddingHorizontal:10,paddingVertical:4,fontSize:10},meta:{color:'#899383',fontSize:10,fontWeight:'800',letterSpacing:1},code:{color:green,fontSize:16,fontWeight:'900',letterSpacing:2},codeSmall:{color:green,fontSize:12,fontWeight:'900',letterSpacing:2},subhead:{color:'#f4f7f0',fontWeight:'900',fontSize:16},member:{paddingVertical:9,borderBottomWidth:1,borderColor:'#293126',flexDirection:'row',justifyContent:'space-between',gap:8},memberName:{color:'#f2f5ee',fontWeight:'700',flex:1},memberMeta:{color:green,fontSize:9,fontWeight:'800'},stats:{flexDirection:'row',justifyContent:'space-around',paddingVertical:14,borderTopWidth:1,borderBottomWidth:1,borderColor:'#30382d'},stat:{alignItems:'center',gap:4},statValue:{color:green,fontWeight:'900',fontSize:23},statLabel:{color:'#929b8e',fontSize:9,fontWeight:'800'},message:{color:'#ffd6a0',fontSize:12,lineHeight:18},messageBox:{backgroundColor:'#2b2417',padding:12,borderRadius:10,marginBottom:12}})
