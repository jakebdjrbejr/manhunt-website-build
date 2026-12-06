import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, SafeAreaView, ScrollView, Share, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './src/lib/supabase'
import CreateLobbyScreen from './src/screens/CreateLobbyScreen'
import { manhuntApi } from './src/lib/api'

type Game = { id:string; code:string; name:string; description:string; host_id:string; min_players:number; max_players:number; hunter_count:number; duration_minutes:number; status:string; player_count:number; created_at:string; ends_at:string|null }
type Member = { user_id:string; role:string; is_ready:boolean; status:string; profiles?:{username:string}|{username:string}[]|null }
type Announcement = { id:string; title:string; body:string; category:string; created_at:string }

const green='#d64ba7'
const cardFields='id,code,name,description,host_id,min_players,max_players,hunter_count,duration_minutes,status,player_count,created_at,ends_at'

export default function App(){
 const [session,setSession]=useState<Session|null>(null)
 const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [username,setUsername]=useState('')
 const [register,setRegister]=useState(false); const [busy,setBusy]=useState(false); const [message,setMessage]=useState('')
 const [tab,setTab]=useState<'games'|'leaderboard'|'news'|'profile'|'settings'>('games')
 const [leaderboard,setLeaderboard]=useState<any[]>([])
 const [games,setGames]=useState<Game[]>([]); const [announcements,setAnnouncements]=useState<Announcement[]>([])
 const [currentGame,setCurrentGame]=useState<Game|null>(null); const [members,setMembers]=useState<Member[]>([])
 const [joinCode,setJoinCode]=useState(''); const [loading,setLoading]=useState(false)
 const [showCreate,setShowCreate]=useState(false)
 const [profile,setProfile]=useState<any>(null)
 const [remainingSeconds,setRemainingSeconds]=useState(0)

 useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])

 const refresh=useCallback(async()=>{
  if(!session?.user)return
  setLoading(true)
  try{
   const [g,a,p,m]=await Promise.all([
    supabase.from('games').select(cardFields).eq('status','lobby').eq('is_public',true).order('created_at',{ascending:false}).limit(30),
    supabase.from('announcements').select('id,title,body,category,created_at').eq('is_published',true).order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(20),
    supabase.from('profiles').select('id,username,bio,games_played,wins,losses,catches,avatar_url').eq('id',session.user.id).maybeSingle(),
    supabase.from('game_members').select('game_id').eq('user_id',session.user.id).in('status',['active','caught']).limit(1)
   ])
   if(g.error)throw g.error
   setGames((g.data||[]) as Game[]);setAnnouncements((a.data||[]) as Announcement[]);setProfile(p.data)
   const {data:leaders}=await supabase.from('profiles').select('id,username,avatar_url,games_played,wins,catches').order('wins',{ascending:false}).order('games_played',{ascending:false}).limit(50)
   setLeaderboard(leaders||[])
   if(m.data?.[0]?.game_id){
    const {data:cg}=await supabase.from('games').select(cardFields).eq('id',m.data[0].game_id).maybeSingle()
    if(cg)setCurrentGame(cg as Game)
   }else setCurrentGame(null)
  }catch(e:any){setMessage(e.message||'Could not refresh MANHUNT data.')}
  finally{setLoading(false)}
 },[session])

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
  try {
   const r=register
    ?await supabase.auth.signUp({email:email.trim(),password,options:{data:{username:username.trim()}}})
    :await supabase.auth.signInWithPassword({email:email.trim(),password})
   if(r.error) setMessage(r.error.message)
   else setMessage(register?'Check your email to verify your account.':'Signed in.')
  } catch(e) {
   setMessage(e instanceof Error?e.message:'Could not contact the MANHUNT account service. Please try again.')
  } finally {
   setBusy(false)
  }
 }
 async function joinGame(code:string){
  const clean=code.trim().toUpperCase()
  if(!/^[A-Z0-9]{6}$/.test(clean)){setMessage('Enter the six-character lobby code.');return}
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
 async function leave(){if(!currentGame)return;Alert.alert('Leave this lobby?','You will leave the current game.',[{text:'Cancel',style:'cancel'},{text:'Leave',style:'destructive',onPress:()=>gameAction('leave_game')}])}
 async function emergency(){if(!currentGame)return;Alert.alert('Emergency stop','This ends the game for everyone. Use it if anyone feels unsafe or needs the game to stop.',[{text:'Cancel',style:'cancel'},{text:'STOP GAME',style:'destructive',onPress:()=>gameAction('emergency_stop',{p_reason:'Player requested emergency stop'})}])}

 if(!session)return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><ScrollView contentContainerStyle={s.page}><Brand/><View style={s.card}><Text style={s.kicker}>PLAYER ACCOUNT</Text><Text style={s.heading}>{register?'Create account':'Welcome back'}</Text><Text style={s.body}>Sign in to the MANHUNT player platform.</Text>{register&&<Field value={username} onChangeText={setUsername} placeholder="Username (3–20 characters)"/>}<Field value={email} onChangeText={setEmail} placeholder="Email address" keyboardType="email-address"/><Field value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" secureTextEntry/>{!!message&&<Text style={s.message}>{message}</Text>}<Action title={register?'CREATE ACCOUNT':'SIGN IN'} onPress={authSubmit} disabled={busy} busy={busy}/><TouchableOpacity onPress={()=>{setRegister(!register);setMessage('')}}><Text style={s.link}>{register?'Already registered? Sign in':'New to MANHUNT? Create an account'}</Text></TouchableOpacity></View><Safety/><Text style={s.footer}>MANHUNT • PLAYER BUILD 0.3.0</Text></ScrollView></SafeAreaView>

 return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.top}><View><Text style={s.word}>MANHUNT</Text><Text style={s.tag}>PLAYER NETWORK</Text></View><TouchableOpacity onPress={refresh} style={s.refresh}><Text style={s.refreshText}>↻</Text></TouchableOpacity></View>
 <View style={s.tabs}>{([{id:'games',label:'GAME',icon:'⌂'},{id:'leaderboard',label:'RANKS',icon:'♛'},{id:'news',label:'NEWS',icon:'◈'},{id:'profile',label:'PROFILE',icon:'●'},{id:'settings',label:'SETTINGS',icon:'⚙'}] as const).map(t=><TouchableOpacity key={t.id} onPress={()=>setTab(t.id)} style={s.bottomTab}><Text style={[s.bottomIcon,tab===t.id&&s.tabTextActive]}>{t.icon}</Text><Text style={[s.bottomLabel,tab===t.id&&s.tabTextActive]}>{t.label}</Text></TouchableOpacity>)}</View>
 <ScrollView contentContainerStyle={s.content}>
 {!!message&&<TouchableOpacity onPress={()=>setMessage('')} style={s.messageBox}><Text style={s.message}>{message}  ×</Text></TouchableOpacity>}
 {currentGame?.status==='active'?<View style={s.card}><Text style={s.kicker}>GAME IN PROGRESS</Text><Text style={s.heading}>{currentGame.name}</Text><Text style={s.code}>CODE  {currentGame.code}</Text><Text style={s.body}>Your assigned role: <Text style={{color:green,fontWeight:'900'}}>{(({hunter:'CHECKPOINT TEAM',hider:'CLUE TEAM'} as Record<string,string>)[members.find(m=>m.user_id===session.user.id)?.role||'']||'PENDING')}</Text></Text><Text style={s.subhead}>TIME REMAINING</Text><Text style={s.code}>{Math.floor(remainingSeconds/60).toString().padStart(2,'0')}:{(remainingSeconds%60).toString().padStart(2,'0')}</Text><Text style={s.body}>Stay within the agreed supervised public venue. No chasing, running, physical contact, roads, private property or sharing live location. Anyone can stop or leave the game.</Text><Text style={s.subhead}>CHECKPOINT CHALLENGE</Text><Text style={s.body}>This is a stationary, team-based clue game. Stay with your agreed team in the supervised public venue. Do not follow, chase, hide from, or approach other players. Use clues and checkpoints only; never share anyone’s live location.</Text><Action title="EMERGENCY STOP" kind="danger" onPress={emergency}/>{session.user.id!==currentGame.host_id&&<Action title="LEAVE GAME" kind="secondary" onPress={leave}/>}</View>:currentGame?<LobbyRoom game={currentGame} members={members} userId={session.user.id} loading={loading} onReady={()=>gameAction('set_ready',{p_ready:true})} onNotReady={()=>gameAction('set_ready',{p_ready:false})} onStart={()=>gameAction('start_game')} onLeave={leave} onStop={emergency}/>:tab==='games'?<>{showCreate?<CreateLobbyScreen onCancel={()=>setShowCreate(false)} onCreated={async(id)=>{const {data:g,error}=await supabase.from('games').select(cardFields).eq('id',id).single();if(error){setMessage(error.message);return}setCurrentGame(g as Game);setShowCreate(false);await loadMembers(id);await refresh()}}/>:<><View style={s.card}><Text style={s.kicker}>HOST A GAME</Text><Text style={s.heading}>Create a private lobby</Text><Text style={s.body}>Set up a supervised public venue and invite people you know using a private code.</Text><Action title="CREATE GAME" onPress={()=>setShowCreate(true)}/></View><View style={s.card}><Text style={s.kicker}>JOIN A GAME</Text><Text style={s.heading}>Enter lobby code</Text><Text style={s.body}>Ask the host for their six-character code. Only join games with people you know and in a suitable supervised public place.</Text><Field value={joinCode} onChangeText={setJoinCode} placeholder="ABC123" autoCapitalize="characters" maxLength={6}/><Action title="JOIN LOBBY" onPress={()=>joinGame(joinCode)} disabled={loading} busy={loading}/></View><Text style={s.section}>PUBLIC LOBBIES</Text>{loading?<ActivityIndicator color={green}/>:games.length===0?<View style={s.card}><Text style={s.body}>No public lobbies are available right now.</Text></View>:games.map(g=><View key={g.id} style={s.gameCard}><View style={s.row}><Text style={s.gameTitle}>{g.name}</Text><Text style={s.pill}>{g.player_count}/{g.max_players}</Text></View><Text style={s.body}>{g.description||'No description'} </Text><Text style={s.meta}>{g.duration_minutes} MIN · {g.min_players}+ PLAYERS · {g.hunter_count} HUNTER(S)</Text><Text style={s.codeSmall}>CODE {g.code}</Text><Action title="JOIN THIS LOBBY" onPress={()=>joinGame(g.code)} disabled={loading}/></View>)}</>}</>:tab==='leaderboard'?<><View style={s.card}><Text style={s.kicker}>GLOBAL RANKINGS</Text><Text style={s.heading}>Leaderboard</Text><Text style={s.body}>Player rankings based on recorded wins and games played.</Text></View>{leaderboard.map((p,i)=><View key={p.id} style={s.gameCard}><View style={s.row}><Text style={s.gameTitle}>{i+1}.  {p.username||'Player'}</Text><Text style={s.pill}>{p.wins||0} WINS</Text></View><Text style={s.meta}>{p.games_played||0} GAMES PLAYED · {p.catches||0} CATCHES</Text></View>)}</>:tab==='news'?<><Text style={s.section}>ANNOUNCEMENTS</Text>{announcements.map(a=><View key={a.id} style={s.card}><Text style={s.kicker}>{a.category.toUpperCase()}</Text><Text style={s.subhead}>{a.title}</Text><Text style={s.body}>{a.body}</Text></View>)}{announcements.length===0&&<Text style={s.body}>No announcements yet.</Text>}</>:tab==='settings'?<><View style={s.card}><Text style={s.kicker}>PLAYER PROFILE</Text><Text style={s.heading}>{profile?.username||'Player'}</Text><Text style={s.body}>{session.user.email}</Text><View style={s.stats}><Stat label="GAMES" value={profile?.games_played??0}/><Stat label="WINS" value={profile?.wins??0}/><Stat label="CATCHES" value={profile?.catches??0}/></View><Text style={s.body}>Losses: {profile?.losses??0}</Text><Action title="SIGN OUT" kind="secondary" onPress={()=>supabase.auth.signOut()}/></View><Safety/></>:<><View style={s.card}><Text style={s.kicker}>APP PREFERENCES</Text><Text style={s.heading}>Settings</Text><Text style={s.body}>Manage your MANHUNT account and app preferences.</Text><Text style={s.subhead}>ACCOUNT EMAIL</Text><Text style={s.body}>{session.user.email}</Text><Action title="SIGN OUT" kind="secondary" onPress={()=>supabase.auth.signOut()}/></View><View style={s.card}><Text style={s.subhead}>PLAY SAFELY</Text><Text style={s.body}>Only take part in agreed supervised public venues. No live player tracking, chasing, following or physical contact. You can leave or stop a game at any time.</Text></View></>}
 <Text style={s.footer}>MANHUNT • PLAYER BUILD 0.3.0</Text></ScrollView></SafeAreaView>
}


function LobbyRoom({game,members,userId,loading,onReady,onNotReady,onStart,onLeave,onStop}:any){
 const [sharing,setSharing]=useState(false)
 const me=members.find((m:Member)=>m.user_id===userId)
 const team=(role:string)=>members.filter((m:Member)=>m.role===role)
 const ready=members.filter((m:Member)=>m.is_ready).length
 const isHost=game.host_id===userId
 async function invite(){
  setSharing(true)
  try{await Share.share({message:`Join my MANHUNT clue challenge! Lobby code: ${game.code}. Only join if you know the host and the game is taking place in an agreed supervised public venue.`})}
  finally{setSharing(false)}
 }
 const panel={backgroundColor:'#17191f',borderColor:'#292c36',borderWidth:1,borderRadius:20,padding:17,flex:1,minHeight:118}
 const small={color:'#9296a5',fontSize:12}
 const heading={color:'#f7f7fb',fontSize:25,fontWeight:'900' as const}
 const action=(title:string,fn:()=>void,kind='primary')=><TouchableOpacity onPress={fn} disabled={loading||sharing} style={{backgroundColor:kind==='primary'?'#d64ba7':kind==='danger'?'#4a202b':'#22252e',borderColor:kind==='secondary'?'#3a3e49':'transparent',borderWidth:1,borderRadius:15,paddingVertical:16,paddingHorizontal:18,alignItems:'center',marginTop:9,opacity:loading ? 0.6 : 1}}><Text style={{color:kind==='secondary'?'#f1eff7':'#fff',fontSize:14,fontWeight:'900',letterSpacing:.4}}>{title}</Text></TouchableOpacity>
 return <View style={{gap:15,marginBottom:18}}>
  <View style={{backgroundColor:'#17151f',borderColor:'#443047',borderWidth:1,borderRadius:27,padding:22,alignItems:'center',overflow:'hidden'}}>
   <Text style={{color:'#c5a6c5',fontSize:12,fontWeight:'800',letterSpacing:2}}>YOUR PRIVATE LOBBY</Text>
   <Text style={{color:'#fff',fontSize:19,fontWeight:'700',marginTop:9}}>Join code</Text>
   <Text selectable style={{color:'#fff',fontSize:48,fontWeight:'900',letterSpacing:8,marginVertical:4}}>{game.code}</Text>
   <TouchableOpacity onPress={invite} disabled={sharing} style={{backgroundColor:'#d64ba7',borderRadius:30,paddingVertical:15,paddingHorizontal:24,width:'100%',alignItems:'center',marginTop:10}}>
    <Text style={{color:'#fff',fontSize:16,fontWeight:'900'}}>{sharing?'Opening share…':'♧  Invite friends'}</Text>
   </TouchableOpacity>
   <Text style={{color:'#9d93a2',fontSize:11,marginTop:11}}>Share this code only with people you know.</Text>
  </View>
  <View style={{flexDirection:'row',gap:11}}>
   <View style={panel}>
    <Text style={{color:'#a9a4b5',fontSize:13,fontWeight:'800'}}>✦  CHECKPOINT TEAM</Text>
    <Text style={{color:'#fff',fontSize:25,fontWeight:'900',marginTop:7}}>{team('hunter').length}</Text>
    <Text style={small}>{team('hunter').map((m:Member)=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return p?.username||'Player'}).join(', ')||'Nobody yet'}</Text>
   </View>
   <View style={panel}>
    <Text style={{color:'#a9a4b5',fontSize:13,fontWeight:'800'}}>◎  CLUE TEAM</Text>
    <Text style={{color:'#fff',fontSize:25,fontWeight:'900',marginTop:7}}>{team('hider').length}</Text>
    <Text style={small}>{team('hider').map((m:Member)=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return (p?.username||'Player')+(m.user_id===userId?' · You':'')}).join(', ')||'Waiting for players'}</Text>
   </View>
  </View>
  <View style={{backgroundColor:'#bd429c',borderRadius:22,padding:17,flexDirection:'row',alignItems:'center',gap:14}}>
   <View style={{flex:1}}>
    <Text style={{color:'#fff',fontSize:22,fontWeight:'900'}}>{members.length} of {game.max_players} players</Text>
    <Text style={{color:'#ffe8f7',fontSize:13,marginTop:3}}>{ready} ready · Minimum {game.min_players} players</Text>
    <View style={{height:6,backgroundColor:'#873777',borderRadius:9,marginTop:12,overflow:'hidden'}}><View style={{height:6,width:`${Math.min(100,members.length/Math.max(1,game.max_players)*100)}%`,backgroundColor:'#fff',borderRadius:9}}/></View>
   </View>
   <View style={{backgroundColor:'#fff',borderRadius:30,paddingHorizontal:13,paddingVertical:9}}><Text style={{color:'#9d347f',fontWeight:'900',fontSize:12}}>LOBBY</Text></View>
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
   <View style={[panel,{minHeight:86}]}><Text style={small}>GAME MODE</Text><Text style={{color:'#fff',fontWeight:'900',fontSize:17,marginTop:5}}>Clue challenge</Text></View>
   <View style={[panel,{minHeight:86}]}><Text style={small}>DURATION</Text><Text style={{color:'#fff',fontWeight:'900',fontSize:17,marginTop:5}}>{game.duration_minutes} minutes</Text></View>
   <View style={[panel,{minHeight:86}]}><Text style={small}>PLAY STYLE</Text><Text style={{color:'#fff',fontWeight:'900',fontSize:17,marginTop:5}}>Team checkpoints</Text></View>
   <View style={[panel,{minHeight:86}]}><Text style={small}>ACCESS</Text><Text style={{color:'#fff',fontWeight:'900',fontSize:17,marginTop:5}}>Private code</Text></View>
  </View>
  <View style={{backgroundColor:'#17191f',borderRadius:18,borderWidth:1,borderColor:'#292c36',padding:16}}>
   <Text style={{color:'#fff',fontWeight:'900',fontSize:16}}>How this game works</Text>
   <Text style={{color:'#b1b2bc',fontSize:13,lineHeight:20,marginTop:7}}>Stay with your team at the agreed supervised public venue and solve clues together. No chasing, following, hiding, physical contact or live location sharing. Anyone can stop or leave at any time.</Text>
  </View>
  {me?.is_ready?action('✓  YOU ARE READY · TAP TO UNREADY',onNotReady,'secondary'):action('I’M READY',onReady)}
  {isHost&&action('START CLUE CHALLENGE',onStart)}
  {action('LEAVE LOBBY',onLeave,'secondary')}
  {action('STOP GAME',onStop,'danger')}
  <Text style={{color:'#777985',fontSize:11,textAlign:'center'}}>Waiting for players · Invite your team to join</Text>
 </View>
}

function Brand(){return <View style={s.brand}><View style={s.mark}><Text style={s.markText}>M</Text></View><Text style={s.word}>MANHUNT</Text><Text style={s.tag}>THE GAME STARTS HERE</Text></View>}
function Field(props:any){return <TextInput {...props} placeholderTextColor="#737b70" style={s.input}/>}
function Action({title,onPress,kind='primary',disabled=false,busy=false}:any){return <TouchableOpacity onPress={onPress} disabled={disabled} style={[s.button,kind==='secondary'&&s.buttonSecondary,kind==='danger'&&s.buttonDanger,disabled&&{opacity:.55}]}>{busy?<ActivityIndicator color="#10130b"/>:<Text style={[s.buttonText,kind!=='primary'&&s.buttonTextSecondary]}>{title}</Text>}</TouchableOpacity>}
function Safety(){return <View style={s.notice}><Text style={s.noticeTitle}>PLAY FAIR. PLAY SAFE.</Text><Text style={s.noticeBody}>Play only in agreed public areas with appropriate supervision. Never use roads or private property. No physical contact, chasing anyone who opts out, or blocking exits. Anyone can stop the game or leave at any time.</Text></View>}
function Stat({label,value}:any){return <View style={s.stat}><Text style={s.statValue}>{value}</Text><Text style={s.statLabel}>{label}</Text></View>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#090b09'},page:{flexGrow:1,padding:22,justifyContent:'center',gap:20},brand:{alignItems:'center',marginBottom:8},mark:{width:62,height:62,borderRadius:18,borderWidth:1,borderColor:green,alignItems:'center',justifyContent:'center',backgroundColor:'#182011'},markText:{fontSize:36,fontWeight:'900',color:green},word:{color:'#f4f7f0',fontSize:25,fontWeight:'900',letterSpacing:4},tag:{color:green,fontSize:9,letterSpacing:3,marginTop:5},card:{backgroundColor:'#141814',borderColor:'#293126',borderWidth:1,borderRadius:20,padding:19,gap:13,marginBottom:13},kicker:{color:green,fontSize:10,fontWeight:'900',letterSpacing:2},heading:{color:'#f6f8f3',fontSize:25,fontWeight:'900'},body:{color:'#a4ada0',fontSize:13,lineHeight:20},input:{backgroundColor:'#0b0e0b',borderColor:'#343d30',borderWidth:1,borderRadius:11,padding:14,color:'#fff',fontSize:15},button:{backgroundColor:green,borderRadius:11,padding:15,alignItems:'center',marginTop:3},buttonSecondary:{backgroundColor:'transparent',borderWidth:1,borderColor:'#46513f'},buttonDanger:{backgroundColor:'#ff4b4b'},buttonText:{color:'#10130b',fontWeight:'900',letterSpacing:1,fontSize:12},buttonTextSecondary:{color:'#e6ecdf'},link:{color:green,textAlign:'center',padding:8,fontWeight:'700'},notice:{borderLeftWidth:3,borderLeftColor:'#ff4b4b',paddingLeft:13,gap:6,marginVertical:5},noticeTitle:{color:'#ff6666',fontWeight:'900',fontSize:11,letterSpacing:1.3},noticeBody:{color:'#929b8e',fontSize:11,lineHeight:17},footer:{color:'#596255',fontSize:9,textAlign:'center',letterSpacing:1,marginTop:12},top:{paddingHorizontal:20,paddingTop:14,paddingBottom:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},refresh:{padding:8},refreshText:{color:green,fontSize:28},tabs:{flexDirection:'row',borderTopWidth:1,borderColor:'#283026',paddingHorizontal:5,paddingTop:7,paddingBottom:8,backgroundColor:'#101218'},bottomTab:{flex:1,alignItems:'center',justifyContent:'center',gap:4,paddingVertical:5},bottomIcon:{color:'#8e91a0',fontSize:19,fontWeight:'900'},bottomLabel:{color:'#8e91a0',fontSize:8,fontWeight:'900',letterSpacing:.5},tab:{flex:1,alignItems:'center',padding:13,borderBottomWidth:2,borderColor:'transparent'},tabActive:{borderColor:green},tabText:{color:'#7d8777',fontSize:10,fontWeight:'800',letterSpacing:1},tabTextActive:{color:green},content:{padding:17,paddingBottom:35},section:{color:green,fontSize:11,fontWeight:'900',letterSpacing:1.5,marginVertical:13},gameCard:{backgroundColor:'#141814',borderColor:'#293126',borderWidth:1,borderRadius:16,padding:16,marginBottom:12,gap:9},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},gameTitle:{color:'#f6f8f3',fontWeight:'900',fontSize:17,flex:1},pill:{color:green,borderColor:'#52633e',borderWidth:1,borderRadius:20,paddingHorizontal:10,paddingVertical:4,fontSize:10},meta:{color:'#899383',fontSize:10,fontWeight:'800',letterSpacing:1},code:{color:green,fontSize:16,fontWeight:'900',letterSpacing:2},codeSmall:{color:green,fontSize:12,fontWeight:'900',letterSpacing:2},subhead:{color:'#f4f7f0',fontWeight:'900',fontSize:16},member:{paddingVertical:9,borderBottomWidth:1,borderColor:'#293126',flexDirection:'row',justifyContent:'space-between',gap:8},memberName:{color:'#f2f5ee',fontWeight:'700',flex:1},memberMeta:{color:green,fontSize:9,fontWeight:'800'},stats:{flexDirection:'row',justifyContent:'space-around',paddingVertical:14,borderTopWidth:1,borderBottomWidth:1,borderColor:'#30382d'},stat:{alignItems:'center',gap:4},statValue:{color:green,fontWeight:'900',fontSize:23},statLabel:{color:'#929b8e',fontSize:9,fontWeight:'800'},message:{color:'#ffd6a0',fontSize:12,lineHeight:18},messageBox:{backgroundColor:'#2b2417',padding:12,borderRadius:10,marginBottom:12}})
