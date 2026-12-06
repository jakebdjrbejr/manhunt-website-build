import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, RefreshControl,
  SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './src/lib/supabase'
import { devApi } from './src/lib/api'

type Game = { id:string; name:string; code:string; status:string; player_count:number; created_at:string }
type Announcement = { id:string; title:string; body:string; category:string; is_pinned:boolean; is_published:boolean; created_at:string }
type Player = { id:string; username:string; is_banned:boolean; games_played:number; wins:number; created_at:string }
type Report = { id:string; reported_user_id:string; reason:string; details:string; status:string; created_at:string }
type Overview = { games:Game[]; announcements:Announcement[]; players:Player[]; reports:Report[] }

const empty:Overview = { games:[], announcements:[], players:[], reports:[] }
const niceDate = (value:string) => new Date(value).toLocaleString()
const shortId = (value:string) => value.slice(0,8).toUpperCase()

export default function App() {
  const [session,setSession] = useState<Session|null>(null)
  const [checking,setChecking] = useState(true)
  const [allowed,setAllowed] = useState(false)
  const [loading,setLoading] = useState(false)
  const [refreshing,setRefreshing] = useState(false)
  const [message,setMessage] = useState('')
  const [overview,setOverview] = useState<Overview>(empty)
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [title,setTitle] = useState('')
  const [body,setBody] = useState('')
  const [category,setCategory] = useState('news')
  const [pinned,setPinned] = useState(false)
  const [tab,setTab] = useState<'overview'|'announcements'|'reports'|'players'>('overview')
  const [notes,setNotes] = useState<Record<string,string>>({})

  const loadOverview = useCallback(async () => {
    const data = await devApi<Overview>('admin_overview')
    setOverview({ ...empty, ...data })
  }, [])

  const verifyAccess = useCallback(async () => {
    if (!session) { setAllowed(false); setChecking(false); return }
    setChecking(true)
    try {
      const result = await devApi<{allowed:boolean}>('admin_status')
      setAllowed(result.allowed)
      if (result.allowed) await loadOverview()
    } catch (e) {
      setAllowed(false)
      setMessage(e instanceof Error ? e.message : 'Could not verify administrator access.')
    } finally { setChecking(false) }
  }, [session,loadOverview])

  useEffect(() => {
    supabase.auth.getSession().then(({data}) => setSession(data.session))
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => setSession(next))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => { void verifyAccess() }, [verifyAccess])

  const refresh = async () => {
    setRefreshing(true)
    try { await loadOverview(); setMessage('Dashboard updated.') }
    catch(e) { setMessage(e instanceof Error ? e.message : 'Refresh failed.') }
    finally { setRefreshing(false) }
  }

  const signIn = async () => {
    if (!email.trim() || !password) { setMessage('Enter your administrator email and password.'); return }
    setLoading(true); setMessage('')
    try {
      const {error} = await supabase.auth.signInWithPassword({email:email.trim(),password})
      if (error) setMessage(error.message)
      else { setPassword(''); setMessage('Signed in. Checking owner access…') }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not contact the administrator sign-in service. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setOverview(empty); setAllowed(false); setMessage('Signed out.')
  }

  const publish = async () => {
    if (title.trim().length < 3 || !body.trim()) { setMessage('Add a title (at least 3 characters) and announcement text.'); return }
    setLoading(true)
    try {
      await devApi('publish_announcement',{title:title.trim(),body:body.trim(),category,is_pinned:pinned,is_published:true})
      setTitle(''); setBody(''); setPinned(false)
      await loadOverview(); setMessage('Announcement published to MANHUNT.')
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Could not publish announcement.') }
    finally { setLoading(false) }
  }

  const reportAction = async (reportId:string,status:'reviewing'|'actioned'|'dismissed') => {
    setLoading(true)
    try {
      await devApi('update_report',{report_id:reportId,status,admin_notes:notes[reportId]||''})
      await loadOverview(); setMessage('Report updated.')
    } catch(e) { setMessage(e instanceof Error ? e.message : 'Could not update report.') }
    finally { setLoading(false) }
  }

  const moderate = (player:Player,action:'warn'|'ban'|'unban') => {
    Alert.alert(
      action==='ban'?'Ban this account?':action==='unban'?'Restore this account?':'Issue a warning?',
      'This action will be recorded in the moderation log.',
      [{text:'Cancel',style:'cancel'},{text:'Confirm',style:action==='ban'?'destructive':'default',onPress:async()=>{
        setLoading(true)
        try { await devApi('moderate_player',{user_id:player.id,action,reason:notes[player.id]||'Administrator action'}); await loadOverview(); setMessage('Moderation action saved.') }
        catch(e) { setMessage(e instanceof Error ? e.message : 'Moderation failed.') }
        finally { setLoading(false) }
      }}]
    )
  }

  const stopGame = (game:Game) => Alert.alert('Stop this game?',`This will cancel “${game.name}” for every participant.`,[
    {text:'Keep running',style:'cancel'},
    {text:'Stop game',style:'destructive',onPress:async()=>{
      setLoading(true)
      try { await devApi('stop_game',{game_id:game.id}); await loadOverview(); setMessage('Game stopped.') }
      catch(e) { setMessage(e instanceof Error ? e.message : 'Could not stop game.') }
      finally { setLoading(false) }
    }},
  ])

  const field = (label:string,value:string,onChangeText:(v:string)=>void,placeholder:string,multiline=false) => (
    <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#657064" multiline={multiline} style={[s.input,multiline&&s.multiline]} /></View>
  )
  const button = (label:string,onPress:()=>void,kind:'primary'|'quiet'|'danger'='primary',disabled=false) => (
    <TouchableOpacity onPress={onPress} disabled={disabled||loading} style={[s.button,kind==='quiet'&&s.quiet,kind==='danger'&&s.danger,(disabled||loading)&&s.disabled]}><Text style={[s.buttonText,kind==='quiet'&&s.quietText]}>{label}</Text></TouchableOpacity>
  )
  const card = (children:React.ReactNode) => <View style={s.card}>{children}</View>

  if (checking) return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.center}><ActivityIndicator color="#c7ff47" size="large"/><Text style={s.muted}>VERIFYING PRIVATE ACCESS</Text></View></SafeAreaView>

  if (!session) return (
    <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><KeyboardAvoidingView style={s.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView contentContainerStyle={s.loginWrap} keyboardShouldPersistTaps="handled">
        <Text style={s.brand}>MANHUNT <Text style={s.accent}>DEV</Text></Text>
        <Text style={s.heading}>Control room.</Text>
        <Text style={s.muted}>Private administrator sign-in. Only accounts on the server-side owner allowlist can open the console.</Text>
        {field('ADMIN EMAIL',email,setEmail,'you@example.com')}
        {field('PASSWORD',password,setPassword,'Your password')}
        {button('SIGN IN',signIn)}
        {!!message&&<Text style={s.message}>{message}</Text>}
        <Text style={s.foot}>MANHUNT DEV · PRIVATE ACCESS ONLY</Text>
      </ScrollView>
    </KeyboardAvoidingView></SafeAreaView>
  )

  if (!allowed) return (
    <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.wrap}>
      <Text style={s.brand}>MANHUNT <Text style={s.accent}>DEV</Text></Text>
      <Text style={s.heading}>Access not authorised.</Text>
      <Text style={s.muted}>This signed-in account is not on the administrator allowlist. Ask the project owner to add the exact verified email address to the private allowlist in Supabase. The app cannot grant itself admin access.</Text>
      {!!message&&<Text style={s.message}>{message}</Text>}
      {button('SIGN OUT',signOut,'quiet')}
    </View></SafeAreaView>
  )

  return (
    <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.header}>
      <View><Text style={s.brand}>MANHUNT <Text style={s.accent}>DEV</Text></Text><Text style={s.eyebrow}>OWNER CONTROL ROOM</Text></View>
      <TouchableOpacity onPress={signOut} style={s.signOut}><Text style={s.signOutText}>SIGN OUT</Text></TouchableOpacity>
    </View>
    <View style={s.tabs}>{(['overview','announcements','reports','players'] as const).map(t=><TouchableOpacity key={t} onPress={()=>setTab(t)} style={[s.tab,tab===t&&s.tabActive]}><Text style={[s.tabText,tab===t&&s.tabTextActive]}>{t.toUpperCase()}</Text></TouchableOpacity>)}</View>
    <ScrollView style={s.flex} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#c7ff47"/>}>
      {!!message&&<Text style={s.message}>{message}</Text>}
      {tab==='overview'&&<>
        <Text style={s.heading}>Dashboard</Text><Text style={s.muted}>Live platform snapshot · pull down to refresh</Text>
        <View style={s.stats}>{[[overview.games.length,'RECENT GAMES'],[overview.players.length,'PLAYERS'],[overview.reports.filter(r=>r.status==='open').length,'OPEN REPORTS'],[overview.announcements.filter(a=>a.is_published).length,'PUBLISHED POSTS']].map(([n,l])=><View key={String(l)} style={s.stat}><Text style={s.statNum}>{n}</Text><Text style={s.statLabel}>{l}</Text></View>)}</View>
        <Text style={s.section}>RECENT GAMES</Text>
        {overview.games.slice(0,8).map(g=>card(<><View style={s.row}><Text style={s.cardTitle}>{g.name}</Text><Text style={s.pill}>{g.status.toUpperCase()}</Text></View><Text style={s.muted}>Code {g.code} · {g.player_count} players · {niceDate(g.created_at)}</Text>{['lobby','active'].includes(g.status)&&button('STOP GAME',()=>stopGame(g),'danger')}</>))}
        {!overview.games.length&&card(<Text style={s.muted}>No games yet.</Text>)}
      </>}
      {tab==='announcements'&&<>
        <Text style={s.heading}>Announcements</Text><Text style={s.muted}>Publish news and notices to the player app.</Text>
        {card(<><Text style={s.section}>NEW ANNOUNCEMENT</Text>{field('TITLE',title,setTitle,'Announcement headline')}{field('MESSAGE',body,setBody,'Write the update for players…',true)}
          <Text style={s.label}>CATEGORY</Text><View style={s.choices}>{(['news','update','feature','notice'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setCategory(v)} style={[s.choice,category===v&&s.choiceOn]}><Text style={[s.choiceText,category===v&&s.choiceTextOn]}>{v.toUpperCase()}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity onPress={()=>setPinned(!pinned)} style={s.check}><Text style={s.checkText}>{pinned?'☑':'□'} Pin this announcement</Text></TouchableOpacity>{button('PUBLISH ANNOUNCEMENT',publish)}</>)}
        <Text style={s.section}>PUBLISHED / DRAFTS</Text>
        {overview.announcements.map(a=>card(<><View style={s.row}><Text style={s.cardTitle}>{a.title}</Text><Text style={s.pill}>{a.is_published?'LIVE':'DRAFT'}</Text></View><Text style={s.muted}>{a.category.toUpperCase()} · {a.is_pinned?'PINNED · ':''}{niceDate(a.created_at)}</Text><Text style={s.body}>{a.body}</Text></>))}
      </>}
      {tab==='reports'&&<>
        <Text style={s.heading}>Player reports</Text><Text style={s.muted}>Review reports and record the outcome.</Text>
        {overview.reports.map(r=>card(<><View style={s.row}><Text style={s.cardTitle}>Report {shortId(r.id)}</Text><Text style={s.pill}>{r.status.toUpperCase()}</Text></View><Text style={s.body}>{r.reason}</Text><Text style={s.muted}>{r.details||'No additional details'} · {niceDate(r.created_at)}</Text>{field('ADMIN NOTES',notes[r.id]||'',v=>setNotes(p=>({...p,[r.id]:v})),'Record your decision…',true)}<View style={s.actions}>{button('REVIEWING',()=>reportAction(r.id,'reviewing'),'quiet')}{button('ACTIONED',()=>reportAction(r.id,'actioned'))}{button('DISMISS',()=>reportAction(r.id,'dismissed'),'danger')}</View></>))}
        {!overview.reports.length&&card(<Text style={s.muted}>No player reports.</Text>)}
      </>}
      {tab==='players'&&<>
        <Text style={s.heading}>Player management</Text><Text style={s.muted}>Warnings and account restrictions are recorded on the server.</Text>
        {overview.players.map(p=>card(<><View style={s.row}><Text style={s.cardTitle}>{p.username}</Text><Text style={s.pill}>{p.is_banned?'BANNED':'ACTIVE'}</Text></View><Text style={s.muted}>ID {shortId(p.id)} · {p.games_played} games · {p.wins} wins</Text>{field('MODERATION REASON',notes[p.id]||'',v=>setNotes(prev=>({...prev,[p.id]:v})),'Reason for action') }<View style={s.actions}>{button('WARN',()=>moderate(p,'warn'),'quiet')}{p.is_banned?button('UNBAN',()=>moderate(p,'unban')):button('BAN',()=>moderate(p,'ban'),'danger')}</View></>))}
        {!overview.players.length&&card(<Text style={s.muted}>No players yet.</Text>)}
      </>}
      {loading&&<ActivityIndicator color="#c7ff47" style={{margin:16}}/>}
      <Text style={s.foot}>PRIVILEGED ACTIONS ARE SERVER-VERIFIED AND AUDITED.</Text>
    </ScrollView></SafeAreaView>
  )
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#080b08'},flex:{flex:1},wrap:{flex:1,padding:24,justifyContent:'center',gap:16},center:{flex:1,alignItems:'center',justifyContent:'center',gap:16},
 loginWrap:{flexGrow:1,justifyContent:'center',padding:26,gap:18},brand:{color:'#f5f7f2',fontSize:23,fontWeight:'900',letterSpacing:3},accent:{color:'#c7ff47'},heading:{color:'#f6f8f3',fontSize:30,fontWeight:'900',letterSpacing:-.5},muted:{color:'#9aa596',fontSize:13,lineHeight:20},eyebrow:{color:'#83907c',fontSize:9,letterSpacing:2,fontWeight:'800',marginTop:5},
 header:{paddingHorizontal:18,paddingVertical:15,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#20291e'},signOut:{padding:10,borderWidth:1,borderColor:'#384333',borderRadius:10},signOutText:{color:'#c7ff47',fontSize:10,fontWeight:'900',letterSpacing:1},
 tabs:{flexDirection:'row',paddingHorizontal:8,borderBottomWidth:1,borderColor:'#20291e'},tab:{flex:1,alignItems:'center',paddingVertical:13,borderBottomWidth:2,borderColor:'transparent'},tabActive:{borderColor:'#c7ff47'},tabText:{fontSize:9,color:'#788374',fontWeight:'900',letterSpacing:.5},tabTextActive:{color:'#c7ff47'},
 content:{padding:16,gap:13,paddingBottom:35},stats:{flexDirection:'row',flexWrap:'wrap',gap:9},stat:{width:'48%',backgroundColor:'#131a12',borderWidth:1,borderColor:'#263323',borderRadius:14,padding:15},statNum:{color:'#c7ff47',fontSize:28,fontWeight:'900'},statLabel:{color:'#8f9b87',fontSize:9,fontWeight:'900',letterSpacing:1,marginTop:4},
 section:{color:'#c7ff47',fontSize:10,fontWeight:'900',letterSpacing:1.5,marginTop:8},card:{backgroundColor:'#111710',borderColor:'#293526',borderWidth:1,borderRadius:15,padding:15,gap:10},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},cardTitle:{color:'#f3f6ef',fontSize:15,fontWeight:'800',flex:1},pill:{color:'#c7ff47',fontSize:9,fontWeight:'900',borderWidth:1,borderColor:'#40502f',borderRadius:20,paddingHorizontal:9,paddingVertical:5,overflow:'hidden'},body:{color:'#d0d8ca',fontSize:13,lineHeight:20},
 field:{gap:7},label:{color:'#899584',fontSize:9,fontWeight:'900',letterSpacing:1.2},input:{backgroundColor:'#0a0f09',borderWidth:1,borderColor:'#34402e',borderRadius:10,color:'#f4f6f0',paddingHorizontal:12,paddingVertical:11,fontSize:14},multiline:{minHeight:100,textAlignVertical:'top'},
 button:{backgroundColor:'#c7ff47',borderRadius:10,paddingHorizontal:12,paddingVertical:12,alignItems:'center',justifyContent:'center',minWidth:78},buttonText:{color:'#11170c',fontWeight:'900',fontSize:10,letterSpacing:.5},quiet:{backgroundColor:'transparent',borderWidth:1,borderColor:'#4b5942'},quietText:{color:'#d5dfcc'},danger:{backgroundColor:'#48211c',borderWidth:1,borderColor:'#81443a'},disabled:{opacity:.45},
 choices:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{borderWidth:1,borderColor:'#3a4633',borderRadius:9,paddingHorizontal:10,paddingVertical:9},choiceOn:{backgroundColor:'#25331a',borderColor:'#c7ff47'},choiceText:{color:'#9aa596',fontSize:9,fontWeight:'900'},choiceTextOn:{color:'#c7ff47'},check:{paddingVertical:5},checkText:{color:'#d0d8ca',fontSize:13},actions:{flexDirection:'row',flexWrap:'wrap',gap:7},message:{color:'#c7ff47',fontSize:12,lineHeight:18,backgroundColor:'#182114',padding:11,borderRadius:9},foot:{color:'#65715e',fontSize:9,letterSpacing:1.1,textAlign:'center',marginTop:15},
})
